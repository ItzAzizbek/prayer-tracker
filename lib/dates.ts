const pad = (n: number) => String(n).padStart(2, "0");

/** A local calendar day as YYYY-MM-DD. */
export function dateKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function keyFromParts(y: number, m: number, d: number): string {
  return `${y}-${pad(m)}-${pad(d)}`;
}

export function parseKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function isDateKey(key: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  return dateKey(parseKey(key)) === key;
}

/** Whole days from a to b. Negative if b is before a. */
export function diffDays(a: string, b: string): number {
  const [ay, am, ad] = a.split("-").map(Number);
  const [by, bm, bd] = b.split("-").map(Number);
  return Math.round(
    (Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86_400_000,
  );
}

export function addDays(key: string, n: number): string {
  const d = parseKey(key);
  d.setDate(d.getDate() + n);
  return dateKey(d);
}

export function monthKey(key: string): string {
  return key.slice(0, 7);
}

export function daysInMonth(y: number, m: number): number {
  return new Date(y, m, 0).getDate();
}

export const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function longDate(key: string): string {
  return parseKey(key).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

export function clockTime(ms: number, tz?: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
      timeZone: tz,
    }).format(ms);
  } catch {
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
    }).format(ms);
  }
}

/** "in 1 hr 12 min" style text for a wait in milliseconds. */
export function waitText(ms: number): string {
  const mins = Math.ceil(ms / 60_000);
  if (mins <= 1) return "in 1 min";
  if (mins < 60) return `in ${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `in ${h} hr` : `in ${h} hr ${m} min`;
}

/** Turn a number of days into easy words, like "about 2 years and 3 months". */
export function spanText(days: number): string {
  if (days <= 0) return "no time at all";
  if (days === 1) return "1 day";
  if (days < 60) return `${days} days`;
  const months = Math.round(days / 30.44);
  if (months < 12) return `about ${months} months`;
  const y = Math.floor(months / 12);
  const m = months % 12;
  const years = y === 1 ? "1 year" : `${y} years`;
  if (m === 0) return `about ${years}`;
  return `about ${years} and ${m === 1 ? "1 month" : `${m} months`}`;
}
