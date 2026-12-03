"use client";

import { useEffect, useReducer, useState } from "react";
import { monthKey } from "./dates";
import {
  configKey,
  monthUrl,
  parseMonth,
  type Asr,
  type DayTimes,
  type Method,
  type MonthData,
} from "./aladhan";
import type { Place } from "./types";

export type { DayTimes } from "./aladhan";

export const METHODS: { id: number; name: string }[] = [
  { id: 3, name: "Muslim World League" },
  { id: 4, name: "Umm al-Qura University, Makkah" },
  { id: 5, name: "Egyptian General Authority of Survey" },
  { id: 1, name: "University of Islamic Sciences, Karachi" },
  { id: 13, name: "Diyanet, Turkey" },
  { id: 2, name: "Islamic Society of North America" },
  { id: 15, name: "Moonsighting Committee Worldwide" },
  { id: 14, name: "Spiritual Administration of Muslims of Russia" },
  { id: 12, name: "Union of Islamic Organisations of France" },
  { id: 11, name: "Majlis Ugama Islam Singapura" },
  { id: 17, name: "JAKIM, Malaysia" },
  { id: 20, name: "Kementerian Agama, Indonesia" },
  { id: 8, name: "Gulf Region" },
  { id: 9, name: "Kuwait" },
  { id: 10, name: "Qatar" },
  { id: 16, name: "Dubai" },
  { id: 23, name: "Ministry of Awqaf, Jordan" },
  { id: 21, name: "Morocco" },
  { id: 19, name: "Algeria" },
  { id: 18, name: "Tunisia" },
  { id: 22, name: "Comunidade Islamica de Lisboa" },
  { id: 7, name: "University of Tehran" },
  { id: 0, name: "Shia Ithna-Ashari, Qum" },
];

export function placeLabel(place: Place | null): string {
  if (!place) return "No place yet";
  if (place.kind === "city") return `${place.city}, ${place.country}`;
  return "Where my phone is";
}

const PREFIX = "five:times:v1:";
const memory = new Map<string, MonthData>();
const pending = new Map<string, Promise<MonthData>>();

function readMonth(id: string): MonthData | null {
  const hit = memory.get(id);
  if (hit) return hit;
  try {
    const raw = window.localStorage.getItem(PREFIX + id);
    if (raw) {
      const data = JSON.parse(raw) as MonthData;
      memory.set(id, data);
      return data;
    }
  } catch {
    // Fall through and fetch again.
  }
  return null;
}

function saveMonth(id: string, data: MonthData): void {
  memory.set(id, data);
  try {
    // Keep only the months for the current place and rules.
    const keep = id.split("@")[0];
    const stale: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(PREFIX) && !k.startsWith(PREFIX + keep + "@")) {
        stale.push(k);
      }
    }
    stale.forEach((k) => window.localStorage.removeItem(k));
    window.localStorage.setItem(PREFIX + id, JSON.stringify(data));
  } catch {
    // The times still work from memory.
  }
}

export class TimesError extends Error {}

/** Get one month of prayer times. ym looks like "2026-12". */
export function loadMonth(
  place: Place,
  asr: Asr,
  method: Method,
  ym: string,
): Promise<MonthData> {
  const key = configKey(place, asr, method);
  const id = `${key}@${ym}`;
  const cached = readMonth(id);
  if (cached) return Promise.resolve(cached);
  const running = pending.get(id);
  if (running) return running;

  const url = monthUrl(place, asr, method, ym);

  const job = (async () => {
    let res: Response;
    try {
      res = await fetch(url);
    } catch {
      throw new TimesError("We could not reach the internet. Check it and try again.");
    }
    if (!res.ok) {
      throw new TimesError(
        place.kind === "city"
          ? "We could not find that place. Check the spelling and try again."
          : "We could not get the prayer times right now. Try again in a bit.",
      );
    }
    const data = parseMonth(await res.json());
    if (Object.keys(data).length === 0) {
      throw new TimesError("We could not get the prayer times right now. Try again in a bit.");
    }
    saveMonth(id, data);
    return data;
  })();

  pending.set(id, job);
  job.then(
    () => pending.delete(id),
    () => pending.delete(id),
  );
  return job;
}

export type TimesResult = {
  times: DayTimes | null;
  status: "noplace" | "loading" | "ready" | "error";
  error: string | null;
  retry: () => void;
};

/** Prayer times for one day (YYYY-MM-DD). Saved on the phone after the first load. */
export function useDayTimes(
  place: Place | null,
  asr: Asr,
  method: Method,
  day: string,
): TimesResult {
  const ym = monthKey(day);
  const key = configKey(place, asr, method);
  const id = key ? `${key}@${ym}` : null;
  const [, bump] = useReducer((n: number) => n + 1, 0);
  const [attempt, again] = useReducer((n: number) => n + 1, 0);
  const [fail, setFail] = useState<{ id: string; msg: string } | null>(null);

  const times = id ? (readMonth(id)?.[day] ?? null) : null;
  const have = times !== null;

  useEffect(() => {
    if (!place || !id || have) return;
    let alive = true;
    loadMonth(place, asr, method, ym).then(
      () => {
        if (alive) bump();
      },
      (e: unknown) => {
        if (!alive) return;
        const msg =
          e instanceof TimesError
            ? e.message
            : "We could not get the prayer times right now. Try again in a bit.";
        setFail({ id, msg });
      },
    );
    return () => {
      alive = false;
    };
  }, [place, asr, method, ym, id, have, attempt]);

  const failed = !have && fail !== null && fail.id === id;
  return {
    times,
    status: !id ? "noplace" : have ? "ready" : failed ? "error" : "loading",
    error: failed ? fail.msg : null,
    retry: () => {
      setFail(null);
      again();
    },
  };
}
