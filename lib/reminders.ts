"use client";

import { useEffect } from "react";
import { BASE } from "./base";
import { clockTime } from "./dates";
import type { DayTimes } from "./times";
import { DAILY, PRAYER_NAME } from "./types";

export type ReminderSupport = "ok" | "blocked" | "ask" | "none";

/** Can this browser show reminders, and did the person say yes? */
export function reminderSupport(): ReminderSupport {
  if (typeof window === "undefined" || !("Notification" in window)) return "none";
  if (Notification.permission === "granted") return "ok";
  if (Notification.permission === "denied") return "blocked";
  return "ask";
}

export async function askForReminders(): Promise<ReminderSupport> {
  if (reminderSupport() === "none") return "none";
  try {
    await Notification.requestPermission();
  } catch {
    // Some browsers throw instead of answering.
  }
  return reminderSupport();
}

async function show(title: string, body: string, tag: string): Promise<void> {
  const options = { body, tag, icon: `${BASE}/icon-180.png` };
  try {
    // Phones only allow reminders that go through the service worker.
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) {
      await reg.showNotification(title, options);
      return;
    }
  } catch {
    // Try the plain way below.
  }
  try {
    new Notification(title, options);
  } catch {
    // Reminders are not possible here.
  }
}

/**
 * Sets a timer for each prayer left today.
 * This only runs while the app is open. It is the fallback for phones
 * that are not signed up for background reminders (see lib/push.ts).
 */
export function useReminders(on: boolean, times: DayTimes | null, day: string): void {
  useEffect(() => {
    if (!on || !times || reminderSupport() !== "ok") return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    for (const p of DAILY) {
      const at = times[p];
      const wait = at - Date.now();
      if (wait <= 0) continue;
      timers.push(
        setTimeout(() => {
          // A sleeping phone can fire timers late. Skip ones that are too old.
          if (Date.now() - at > 10 * 60_000) return;
          const flag = `five:rang:${day}:${p}`;
          try {
            if (window.sessionStorage.getItem(flag)) return;
            window.sessionStorage.setItem(flag, "1");
          } catch {
            // Carry on and show it.
          }
          show(
            `Time for ${PRAYER_NAME[p]}`,
            `${PRAYER_NAME[p]} started at ${clockTime(at, times.tz)}.`,
            // The server uses the same tag for its reminders.
            `five:${p}:${at}`,
          );
        }, wait),
      );
    }
    return () => timers.forEach(clearTimeout);
  }, [on, times, day]);
}

export function registerWorker(): void {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register(`${BASE}/sw.js`, { updateViaCache: "none" }).catch(() => {
    // The app works without it. Only phone reminders need it.
  });
}
