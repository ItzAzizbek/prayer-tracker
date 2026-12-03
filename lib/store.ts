"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_STATE, ZERO_COUNTS, type AppState, type PrayerKey } from "./types";

const KEY = "five:state:v1";

let cache: AppState | undefined;
const listeners = new Set<() => void>();

function load(): AppState {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) return normalize(JSON.parse(raw));
  } catch {
    // Storage can be blocked. The app still works for this visit.
  }
  return DEFAULT_STATE;
}

/** Fill in anything missing so old or hand-edited data cannot break the app. */
export function normalize(raw: unknown): AppState {
  if (!raw || typeof raw !== "object") return DEFAULT_STATE;
  const r = raw as Partial<AppState>;
  return {
    ...DEFAULT_STATE,
    ...r,
    v: 1,
    base: { ...ZERO_COUNTS, ...(r.base ?? {}) },
    madeUp: { ...ZERO_COUNTS, ...(r.madeUp ?? {}) },
    log: r.log && typeof r.log === "object" ? r.log : {},
  };
}

export function getState(): AppState {
  if (cache === undefined) cache = load();
  return cache;
}

export function setState(
  change: Partial<AppState> | ((s: AppState) => AppState),
): void {
  const prev = getState();
  const next =
    typeof change === "function" ? change(prev) : { ...prev, ...change };
  cache = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Nothing we can do if storage is full or blocked.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY || e.key === null) {
      cache = undefined;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useAppState(): AppState {
  return useSyncExternalStore(subscribe, getState, () => DEFAULT_STATE);
}

export function togglePrayer(day: string, prayer: PrayerKey): void {
  setState((s) => {
    const current = s.log[day] ?? {};
    return {
      ...s,
      log: { ...s.log, [day]: { ...current, [prayer]: !current[prayer] } },
    };
  });
}

export function addMadeUp(prayer: PrayerKey, by: number): void {
  setState((s) => ({
    ...s,
    madeUp: { ...s.madeUp, [prayer]: Math.max(0, s.madeUp[prayer] + by) },
  }));
}

export function wipeEverything(): void {
  try {
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith("five:")) keys.push(k);
    }
    keys.forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // Ignore.
  }
  cache = DEFAULT_STATE;
  listeners.forEach((l) => l());
}

/** A ticking clock that components can read without breaking render rules. */
let now = 0;
let timer: ReturnType<typeof setInterval> | null = null;
const clockListeners = new Set<() => void>();

function tick() {
  now = Date.now();
  clockListeners.forEach((l) => l());
}

function subscribeClock(listener: () => void): () => void {
  clockListeners.add(listener);
  if (timer === null) {
    timer = setInterval(tick, 10_000);
    document.addEventListener("visibilitychange", tick);
  }
  return () => {
    clockListeners.delete(listener);
    if (clockListeners.size === 0 && timer !== null) {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
      timer = null;
    }
  };
}

function getNow(): number {
  if (now === 0) now = Date.now();
  return now;
}

/** The time right now in milliseconds. Updates every ten seconds. */
export function useNow(): number {
  return useSyncExternalStore(subscribeClock, getNow, () => 0);
}
