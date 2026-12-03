export const DAILY = ["fajr", "dhuhr", "asr", "maghrib", "isha"] as const;
export type DailyKey = (typeof DAILY)[number];
export type PrayerKey = DailyKey | "witr";

export const PRAYER_NAME: Record<PrayerKey, string> = {
  fajr: "Fajr",
  dhuhr: "Zuhr",
  asr: "Asr",
  maghrib: "Maghrib",
  isha: "Isha",
  witr: "Witr",
};

export type Counts = Record<PrayerKey, number>;

export const ZERO_COUNTS: Counts = {
  fajr: 0,
  dhuhr: 0,
  asr: 0,
  maghrib: 0,
  isha: 0,
  witr: 0,
};

/** How much of a time span was missed. 1 is all of it. */
export type Share = 1 | 0.5 | 0.25;

/** A stretch of months when prayers were missed. Months are 1 to 12. */
export type Gap = {
  id: string;
  fromY: number;
  fromM: number;
  toY: number;
  toM: number;
  share: Share;
};

export type HistoryMode = "none" | "all" | "some";

export type Place =
  | { kind: "coords"; lat: number; lon: number }
  | { kind: "city"; city: string; country: string };

export type DayLog = Partial<Record<PrayerKey, boolean>>;

export type AppState = {
  v: 1;
  /** True once the first setup is done. */
  ready: boolean;
  name: string;
  birthDate: string;
  dutyAge: number;
  /** The day tracking started, as YYYY-MM-DD. */
  startDate: string;
  /** Prayers owed from before tracking started. */
  base: Counts;
  /** Old prayers made up since tracking started. */
  madeUp: Counts;
  /** Which prayers were prayed on which day. */
  log: Record<string, DayLog>;
  witr: boolean;
  witrStart: string | null;
  place: Place | null;
  asr: "standard" | "hanafi";
  method: "auto" | number;
  reminders: boolean;
  /** True when this phone is signed up for reminders that work with the app closed. */
  pushOn: boolean;
  hideReminderCard: boolean;
  perDay: number;
};

export const DEFAULT_STATE: AppState = {
  v: 1,
  ready: false,
  name: "",
  birthDate: "",
  dutyAge: 12,
  startDate: "",
  base: ZERO_COUNTS,
  madeUp: ZERO_COUNTS,
  log: {},
  witr: false,
  witrStart: null,
  place: null,
  asr: "standard",
  method: "auto",
  reminders: false,
  pushOn: false,
  hideReminderCard: false,
  perDay: 1,
};
