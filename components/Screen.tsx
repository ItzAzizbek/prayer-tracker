"use client";

import { use, useEffect, type ReactNode } from "react";
import { browser } from "react-dom";
import { useRouter } from "next/navigation";
import { dateKey } from "@/lib/dates";
import { usePushSync } from "@/lib/push";
import { registerWorker, useReminders } from "@/lib/reminders";
import { useAppState, useNow } from "@/lib/store";
import { useDayTimes } from "@/lib/times";
import { Splash } from "./ui";

/**
 * Wraps each screen. Your prayers are saved on the phone, so a screen can only
 * be drawn in the browser. This also sends new people to the welcome steps and
 * keeps the prayer reminders running.
 */
export default function Screen({ children }: { children: ReactNode }) {
  use(browser("Your prayers are saved on this phone, so the screen is drawn there."));

  const s = useAppState();
  const router = useRouter();
  const today = dateKey(new Date(useNow()));
  const { times } = useDayTimes(s.place, s.asr, s.method, today);

  // When the server sends reminders, the in-app timers stay off so nothing rings twice.
  usePushSync(s);
  useReminders(s.reminders && !s.pushOn, times, today);

  useEffect(() => {
    registerWorker();
  }, []);

  useEffect(() => {
    if (!s.ready) router.replace("/welcome");
  }, [s.ready, router]);

  if (!s.ready) return <Splash />;
  return <>{children}</>;
}
