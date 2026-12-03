import { sendNotification, WebPushError } from "web-push";
import {
  configKey,
  monthUrl,
  parseMonth,
  type Asr,
  type DayTimes,
  type Method,
  type MonthData,
} from "../aladhan";
import { clockTime } from "../dates";
import { PRAYER_NAME, type Place } from "../types";
import { duePrayers, MAX_LATE_MS, nearbyDayKeys, nearbyMonths } from "./due";
import { listSubs, markSent, removeSubs, type PushSub } from "./store";

/**
 * Sends prayer reminders to phones, even when the app is closed.
 * `tick` is the heart of it: it looks at every phone on the list and
 * sends a reminder to each one whose prayer has just started.
 */

type PushKeys = { subject: string; publicKey: string; privateKey: string };

/** The keys that prove reminders come from this app. Null when they are not set up. */
export function pushKeys(): PushKeys | null {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) return null;
  return { subject, publicKey, privateKey };
}

export type Message = { title: string; body: string; tag: string };

/**
 * sent: the push service took it.
 * gone: the phone no longer wants reminders, so we forget it.
 * rejected: the push service said no in a way that trying again will not fix.
 * failed: a passing problem, worth trying again.
 */
export type SendResult = "sent" | "gone" | "rejected" | "failed";

/** Send one reminder to one phone. */
export async function sendTo(
  sub: Pick<PushSub, "endpoint" | "keys">,
  message: Message,
  keys: PushKeys,
): Promise<SendResult> {
  try {
    await sendNotification(
      { endpoint: sub.endpoint, keys: sub.keys },
      JSON.stringify(message),
      {
        vapidDetails: keys,
        // If the phone is off, the push service gives up after this many seconds.
        TTL: MAX_LATE_MS / 1000,
        urgency: "high",
        timeout: 15_000,
      },
    );
    return "sent";
  } catch (e) {
    if (e instanceof WebPushError) {
      const status = e.statusCode;
      // 404 and 410 mean the phone has turned reminders off or removed the app.
      if (status === 404 || status === 410) return "gone";
      console.error(`[push] could not send a reminder: status ${status}`);
      // Other 4xx answers (except "slow down") mean something is wrong with the
      // request itself, like the keys. Sending it again would get the same answer.
      if (status >= 400 && status < 500 && status !== 429) return "rejected";
      return "failed";
    }
    console.error(`[push] could not send a reminder: ${String(e)}`);
    return "failed";
  }
}

// Prayer times for a month never change, so we keep them in memory.
// They live on globalThis for the same reason the store lock does.
const TIMES = Symbol.for("five.push.times");
const RETRY = Symbol.for("five.push.retry");
const RUNNING = Symbol.for("five.push.running");
type Globals = typeof globalThis & {
  [TIMES]?: Map<string, MonthData>;
  [RETRY]?: Map<string, number>;
  [RUNNING]?: boolean;
};

/** After a failed lookup, wait this long before asking for the same place again. */
const RETRY_AFTER_MS = 2 * 60_000;

async function monthFor(place: Place, asr: Asr, method: Method, ym: string): Promise<MonthData> {
  const g = globalThis as Globals;
  const cache = (g[TIMES] ??= new Map());
  const id = `${configKey(place, asr, method)}@${ym}`;
  const hit = cache.get(id);
  if (hit) return hit;

  // Do not ask again and again for a place that just failed.
  const retry = (g[RETRY] ??= new Map());
  const waitUntil = retry.get(id);
  if (waitUntil !== undefined && Date.now() < waitUntil) {
    throw new Error("waiting before asking for these prayer times again");
  }

  let data: MonthData;
  try {
    const res = await fetch(monthUrl(place, asr, method, ym), {
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`prayer times answered with status ${res.status}`);
    data = parseMonth(await res.json());
    if (Object.keys(data).length === 0) throw new Error("prayer times came back empty");
  } catch (e) {
    if (retry.size >= 500) retry.clear();
    retry.set(id, Date.now() + RETRY_AFTER_MS);
    throw e;
  }
  retry.delete(id);
  // Keep the memory small: drop the oldest entry once there are a lot.
  if (cache.size >= 500) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(id, data);
  return data;
}

/** The days around right now for one place: its yesterday, today and tomorrow. */
async function daysAround(sub: PushSub, now: number): Promise<DayTimes[]> {
  const months = await Promise.all(
    nearbyMonths(now).map((ym) => monthFor(sub.place, sub.asr, sub.method, ym)),
  );
  const days: DayTimes[] = [];
  for (const key of nearbyDayKeys(now)) {
    for (const month of months) {
      const day = month[key];
      if (day) days.push(day);
    }
  }
  return days;
}

export type TickResult = {
  ok: boolean;
  phones: number;
  sent: number;
  removed: number;
  failed: number;
  note?: string;
};

/** Look at every phone and send the reminders that are due. Safe to call often. */
export async function tick(now: number = Date.now()): Promise<TickResult> {
  const empty = { phones: 0, sent: 0, removed: 0, failed: 0 };
  const keys = pushKeys();
  if (!keys) return { ok: false, ...empty, note: "push keys are not set" };

  const g = globalThis as Globals;
  if (g[RUNNING]) return { ok: true, ...empty, note: "already running" };
  g[RUNNING] = true;
  try {
    const subs = await listSubs();
    const result: TickResult = { ok: true, ...empty, phones: subs.length };

    // Phones in the same place with the same settings share one set of times.
    const groups = new Map<string, PushSub[]>();
    for (const sub of subs) {
      const key = configKey(sub.place, sub.asr, sub.method);
      if (!key) continue;
      const list = groups.get(key);
      if (list) list.push(sub);
      else groups.set(key, [sub]);
    }

    const jobs: { sub: PushSub; message: Message; at: number }[] = [];
    for (const list of groups.values()) {
      let days: DayTimes[];
      try {
        days = await daysAround(list[0], now);
      } catch (e) {
        // Try this place again on the next tick.
        console.error(`[push] could not get prayer times: ${String(e)}`);
        result.failed += list.length;
        continue;
      }
      for (const sub of list) {
        for (const due of duePrayers(days, sub.sentUpTo, now)) {
          const name = PRAYER_NAME[due.prayer];
          jobs.push({
            sub,
            at: due.at,
            message: {
              title: `Time for ${name}`,
              body: `${name} started at ${clockTime(due.at, due.tz)}.`,
              // The app uses the same tag, so a phone never shows the same reminder twice.
              tag: `five:${due.prayer}:${due.at}`,
            },
          });
        }
      }
    }

    const sentUpTo = new Map<string, number>();
    const gone: string[] = [];
    // Send a few at a time so one slow phone does not hold up the rest.
    for (let i = 0; i < jobs.length; i += 20) {
      await Promise.all(
        jobs.slice(i, i + 20).map(async ({ sub, message, at }) => {
          const outcome = await sendTo(sub, message, keys);
          if (outcome === "sent") {
            result.sent++;
            sentUpTo.set(sub.endpoint, Math.max(sentUpTo.get(sub.endpoint) ?? 0, at));
          } else if (outcome === "gone") {
            gone.push(sub.endpoint);
          } else if (outcome === "rejected") {
            // Marked as handled so we do not ask again every 30 seconds.
            result.failed++;
            sentUpTo.set(sub.endpoint, Math.max(sentUpTo.get(sub.endpoint) ?? 0, at));
          } else {
            // Not marked as handled, so the next tick tries again while it is still fresh.
            result.failed++;
          }
        }),
      );
    }

    await markSent(sentUpTo);
    result.removed = await removeSubs(gone);
    return result;
  } finally {
    g[RUNNING] = false;
  }
}
