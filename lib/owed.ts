import { addDays, dateKey, daysInMonth, diffDays, keyFromParts, parseKey } from "./dates";
import {
  DAILY,
  ZERO_COUNTS,
  type AppState,
  type Counts,
  type Gap,
  type HistoryMode,
  type PrayerKey,
} from "./types";

export function activePrayers(s: Pick<AppState, "witr">): PrayerKey[] {
  return s.witr ? [...DAILY, "witr"] : [...DAILY];
}

/** The day prayer became a must: the birthday at the chosen age. */
export function dutyStartKey(birthDate: string, dutyAge: number): string {
  const b = parseKey(birthDate);
  return dateKey(new Date(b.getFullYear() + dutyAge, b.getMonth(), b.getDate()));
}

/**
 * Count the days of missed prayer before tracking starts.
 * Only days from the duty start up to (not including) endKey count.
 */
export function estimateMissedDays(input: {
  birthDate: string;
  dutyAge: number;
  mode: HistoryMode;
  gaps: Gap[];
  endKey: string;
}): number {
  const { birthDate, dutyAge, mode, gaps, endKey } = input;
  if (!birthDate || mode === "none") return 0;
  const start = dutyStartKey(birthDate, dutyAge);
  const total = diffDays(start, endKey);
  if (total <= 0) return 0;
  if (mode === "all") return total;

  // One slot per day, so two gaps that overlap are never counted twice.
  const shares = new Float32Array(total);
  for (const g of gaps) {
    const gapStart = keyFromParts(g.fromY, g.fromM, 1);
    const gapEnd = addDays(
      keyFromParts(g.toY, g.toM, daysInMonth(g.toY, g.toM)),
      1,
    );
    const from = Math.max(0, diffDays(start, gapStart));
    const to = Math.min(total, diffDays(start, gapEnd));
    for (let i = from; i < to; i++) {
      if (g.share > shares[i]) shares[i] = g.share;
    }
  }
  let sum = 0;
  for (let i = 0; i < total; i++) sum += shares[i];
  return Math.round(sum);
}

export function countsOf(n: number, witr: boolean): Counts {
  return {
    fajr: n,
    dhuhr: n,
    asr: n,
    maghrib: n,
    isha: n,
    witr: witr ? n : 0,
  };
}

/** Prayers missed on finished days since tracking started. Today is not counted yet. */
export function missedSinceStart(s: AppState, todayKey: string): Counts {
  const out: Counts = { ...ZERO_COUNTS };
  if (!s.startDate) return out;
  const days = Object.keys(s.log);
  for (const p of activePrayers(s)) {
    const from = p === "witr" ? (s.witrStart ?? s.startDate) : s.startDate;
    const span = Math.max(0, diffDays(from, todayKey));
    let prayed = 0;
    for (const day of days) {
      if (day >= from && day < todayKey && s.log[day]?.[p]) prayed++;
    }
    out[p] = Math.max(0, span - prayed);
  }
  return out;
}

/** What is owed right now, per prayer. */
export function owedNow(s: AppState, todayKey: string): Counts {
  const missed = missedSinceStart(s, todayKey);
  const out: Counts = { ...ZERO_COUNTS };
  for (const p of activePrayers(s)) {
    out[p] = Math.max(0, s.base[p] + missed[p] - s.madeUp[p]);
  }
  return out;
}

export function sumCounts(c: Counts, keys: PrayerKey[]): number {
  return keys.reduce((n, k) => n + c[k], 0);
}

export function prayedCount(s: AppState, day: string): number {
  const log = s.log[day];
  if (!log) return 0;
  return activePrayers(s).filter((p) => log[p]).length;
}
