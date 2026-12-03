import type { DayTimes } from "../aladhan";

/**
 * Works out which prayers a phone should be told about right now.
 * This file only does sums. It reads no files and makes no web calls,
 * so it is easy to test.
 */

export const PRAYERS = ["fajr", "dhuhr", "asr", "maghrib", "isha"] as const;
export type DuePrayer = { prayer: (typeof PRAYERS)[number]; at: number; tz: string };

/** A reminder that is more than this late is dropped instead of sent. */
export const MAX_LATE_MS = 10 * 60_000;

const pad = (n: number) => String(n).padStart(2, "0");

function utcKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/**
 * Yesterday, today and tomorrow as YYYY-MM-DD in UTC.
 * Every place on earth is on one of these three dates right now,
 * so looking at all three always finds the place's own "today".
 */
export function nearbyDayKeys(now: number): [string, string, string] {
  const day = 86_400_000;
  return [utcKey(now - day), utcKey(now), utcKey(now + day)];
}

/** The months (YYYY-MM) that the three nearby days fall in. One or two of them. */
export function nearbyMonths(now: number): string[] {
  return [...new Set(nearbyDayKeys(now).map((k) => k.slice(0, 7)))];
}

/**
 * Prayers that started after `sentUpTo` and no later than `now`.
 * Ones that started more than ten minutes ago are left out,
 * because a very late reminder is worse than none.
 */
export function duePrayers(
  days: DayTimes[],
  sentUpTo: number,
  now: number,
  maxLateMs: number = MAX_LATE_MS,
): DuePrayer[] {
  const out: DuePrayer[] = [];
  const seen = new Set<number>();
  for (const day of days) {
    for (const prayer of PRAYERS) {
      const at = day[prayer];
      if (!Number.isFinite(at) || seen.has(at)) continue;
      if (at > sentUpTo && at <= now && now - at <= maxLateMs) {
        seen.add(at);
        out.push({ prayer, at, tz: day.tz });
      }
    }
  }
  return out.sort((a, b) => a.at - b.at);
}
