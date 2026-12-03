import type { AppState, Place } from "./types";

/**
 * Prayer times come from the Aladhan API (https://aladhan.com/prayer-times-api).
 * It works the times out with the rules that official bodies publish, such as
 * Umm al-Qura in Makkah, Diyanet in Turkey and the Muslim World League.
 * When no rule is chosen, it picks the one closest to the place.
 *
 * This file has no browser or server code in it, so both sides can use it.
 */
const API = "https://api.aladhan.com/v1";

export type Asr = AppState["asr"];
export type Method = AppState["method"];

/** Prayer times for one day. Each time is in milliseconds since 1970. */
export type DayTimes = {
  fajr: number;
  sunrise: number;
  dhuhr: number;
  asr: number;
  maghrib: number;
  isha: number;
  hijri: string;
  tz: string;
  method: string;
};

/** One month of days, keyed by YYYY-MM-DD in the place's own calendar. */
export type MonthData = Record<string, DayTimes>;

/** One text key for a place plus its settings. Null when there is no place. */
export function configKey(place: Place | null, asr: Asr, method: Method): string | null {
  if (!place) return null;
  const where =
    place.kind === "coords"
      ? `${place.lat.toFixed(2)},${place.lon.toFixed(2)}`
      : `${place.city.trim().toLowerCase()}/${place.country.trim().toLowerCase()}`;
  return `${where}|${method}|${asr}`;
}

/** The web address for one month of times. ym looks like "2026-12". */
export function monthUrl(place: Place, asr: Asr, method: Method, ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  const q = new URLSearchParams({ iso8601: "true", school: asr === "hanafi" ? "1" : "0" });
  if (method !== "auto") q.set("method", String(method));
  if (place.kind === "coords") {
    q.set("latitude", place.lat.toFixed(2));
    q.set("longitude", place.lon.toFixed(2));
    return `${API}/calendar/${y}/${m}?${q}`;
  }
  q.set("city", place.city.trim());
  q.set("country", place.country.trim());
  return `${API}/calendarByCity/${y}/${m}?${q}`;
}

type ApiDay = {
  timings?: Record<string, string>;
  date?: {
    gregorian?: { date?: string };
    hijri?: { day?: string; year?: string; month?: { en?: string } };
  };
  meta?: { timezone?: string; method?: { name?: string } };
};

function parseDay(d: ApiDay): [string, DayTimes] | null {
  const greg = d.date?.gregorian?.date;
  const timings = d.timings;
  if (!greg || !timings) return null;
  const [dd, mm, yyyy] = greg.split("-");
  if (!dd || !mm || !yyyy) return null;
  const t = (name: string) => Date.parse(timings[name]);
  const hijri = d.date?.hijri;
  const out: DayTimes = {
    fajr: t("Fajr"),
    sunrise: t("Sunrise"),
    dhuhr: t("Dhuhr"),
    asr: t("Asr"),
    maghrib: t("Maghrib"),
    isha: t("Isha"),
    hijri: hijri
      ? `${Number(hijri.day)} ${hijri.month?.en ?? ""} ${hijri.year ?? ""}`.trim()
      : "",
    tz: d.meta?.timezone ?? "UTC",
    method: (d.meta?.method?.name ?? "").replace(/\s*\(experimental\)/i, ""),
  };
  const ok = [out.fajr, out.sunrise, out.dhuhr, out.asr, out.maghrib, out.isha].every(
    Number.isFinite,
  );
  return ok ? [`${yyyy}-${mm}-${dd}`, out] : null;
}

/** Turn the API answer into our own shape. Days that look broken are left out. */
export function parseMonth(body: unknown): MonthData {
  const data: MonthData = {};
  const list = (body as { data?: unknown } | null)?.data;
  if (!Array.isArray(list)) return data;
  for (const d of list as ApiDay[]) {
    const parsed = d && typeof d === "object" ? parseDay(d) : null;
    if (parsed) data[parsed[0]] = parsed[1];
  }
  return data;
}
