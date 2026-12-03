import { promises as fs } from "node:fs";
import path from "node:path";
import type { Asr, Method } from "../aladhan";
import type { Place } from "../types";

/**
 * The list of phones that asked for reminders, kept in one small file.
 *
 * This works on any computer that keeps running and keeps its files
 * (your own machine, a VPS, Railway, Fly, Render with a disk).
 * It does NOT work on hosts that throw files away between requests, like Vercel.
 * There, swap the four functions at the bottom for a real database.
 */

export type PushSub = {
  /** The address the browser gave us to send reminders to. */
  endpoint: string;
  keys: { p256dh: string; auth: string };
  place: Place;
  asr: Asr;
  method: Method;
  /** We have already handled every prayer up to this time. */
  sentUpTo: number;
  createdAt: number;
};

export const MAX_SUBS = 5000;

function filePath(): string {
  const dir = process.env.PUSH_DATA_DIR || path.join(process.cwd(), "data");
  return path.join(dir, "push-subscriptions.json");
}

// The lock lives on globalThis because Next.js can load this file more than once
// (once for the routes, once for the timer). They must all share one queue.
const LOCK = Symbol.for("five.push.store.lock");
type Globals = typeof globalThis & { [LOCK]?: Promise<unknown> };

/** Run one job at a time, so two writes can never mix. */
function inTurn<T>(job: () => Promise<T>): Promise<T> {
  const g = globalThis as Globals;
  const prev = g[LOCK] ?? Promise.resolve();
  const next = prev.then(job, job);
  g[LOCK] = next.catch(() => undefined);
  return next;
}

function looksRight(x: unknown): x is PushSub {
  if (!x || typeof x !== "object") return false;
  const s = x as Partial<PushSub>;
  return (
    typeof s.endpoint === "string" &&
    !!s.keys &&
    typeof s.keys.p256dh === "string" &&
    typeof s.keys.auth === "string" &&
    !!s.place &&
    typeof s.sentUpTo === "number"
  );
}

async function readAll(): Promise<Map<string, PushSub>> {
  const map = new Map<string, PushSub>();
  let raw: string;
  try {
    raw = await fs.readFile(filePath(), "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return map;
    throw e;
  }
  let list: unknown;
  try {
    list = JSON.parse(raw);
  } catch {
    // A broken file must not be silently replaced by an empty one.
    throw new Error(`The reminder list at ${filePath()} is not valid JSON.`);
  }
  if (Array.isArray(list)) {
    for (const item of list) {
      if (looksRight(item)) map.set(item.endpoint, item);
    }
  }
  return map;
}

async function writeAll(map: Map<string, PushSub>): Promise<void> {
  const file = filePath();
  await fs.mkdir(path.dirname(file), { recursive: true });
  // Write to a side file first, then swap. A crash never leaves half a file.
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify([...map.values()], null, 2), { mode: 0o600 });
  await fs.rename(tmp, file);
}

export function listSubs(): Promise<PushSub[]> {
  return inTurn(async () => [...(await readAll()).values()]);
}

export function getSub(endpoint: string): Promise<PushSub | null> {
  return inTurn(async () => (await readAll()).get(endpoint) ?? null);
}

/** Add a phone, or update its place and settings. Returns false when the list is full. */
export function upsertSub(
  input: Omit<PushSub, "sentUpTo" | "createdAt">,
  now: number,
): Promise<boolean> {
  return inTurn(async () => {
    const map = await readAll();
    const old = map.get(input.endpoint);
    if (!old && map.size >= MAX_SUBS) return false;
    map.set(input.endpoint, {
      ...input,
      // A new phone starts from now, so it is never told about a prayer
      // that began before it signed up.
      sentUpTo: old ? old.sentUpTo : now,
      createdAt: old ? old.createdAt : now,
    });
    await writeAll(map);
    return true;
  });
}

export function removeSubs(endpoints: string[]): Promise<number> {
  if (endpoints.length === 0) return Promise.resolve(0);
  return inTurn(async () => {
    const map = await readAll();
    let removed = 0;
    for (const e of endpoints) if (map.delete(e)) removed++;
    if (removed > 0) await writeAll(map);
    return removed;
  });
}

/** Remember that these phones have been told about every prayer up to the given time. */
export function markSent(upTo: Map<string, number>): Promise<void> {
  if (upTo.size === 0) return Promise.resolve();
  return inTurn(async () => {
    const map = await readAll();
    let changed = false;
    for (const [endpoint, time] of upTo) {
      const sub = map.get(endpoint);
      if (sub && time > sub.sentUpTo) {
        sub.sentUpTo = time;
        changed = true;
      }
    }
    if (changed) await writeAll(map);
  });
}
