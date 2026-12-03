"use client";

import { useState } from "react";
import Link from "next/link";
import { addDays, clockTime, dateKey, longDate, waitText } from "@/lib/dates";
import { activePrayers } from "@/lib/owed";
import { pushPossible } from "@/lib/push";
import { askForReminders, reminderSupport } from "@/lib/reminders";
import { setState, togglePrayer, useAppState, useNow } from "@/lib/store";
import { useDayTimes, type DayTimes } from "@/lib/times";
import { PRAYER_NAME, type DailyKey, type PrayerKey } from "@/lib/types";
import SunArc from "./SunArc";
import { PrayerRow } from "./ui";

/** Which prayer is on right now, and which one comes next. */
function whereInDay(t: DayTimes, now: number): { current: DailyKey | null; next: DailyKey } {
  if (now < t.fajr) return { current: null, next: "fajr" };
  if (now < t.sunrise) return { current: "fajr", next: "dhuhr" };
  if (now < t.dhuhr) return { current: null, next: "dhuhr" };
  if (now < t.asr) return { current: "dhuhr", next: "asr" };
  if (now < t.maghrib) return { current: "asr", next: "maghrib" };
  if (now < t.isha) return { current: "maghrib", next: "isha" };
  return { current: "isha", next: "fajr" };
}

function endOf(p: PrayerKey, t: DayTimes): number | null {
  if (p === "fajr") return t.sunrise;
  if (p === "dhuhr") return t.asr;
  if (p === "asr") return t.maghrib;
  if (p === "maghrib") return t.isha;
  return null;
}

export default function Today() {
  const s = useAppState();
  const now = useNow();
  const today = dateKey(new Date(now));
  const { times, status, error, retry } = useDayTimes(s.place, s.asr, s.method, today);
  const tomorrow = useDayTimes(s.place, s.asr, s.method, addDays(today, 1));
  const [reminderNote, setReminderNote] = useState<string | null>(null);

  const log = s.log[today] ?? {};
  const prayers = activePrayers(s);
  const doneCount = prayers.filter((p) => log[p]).length;
  const firstName = s.name.split(/\s+/)[0] ?? "";

  const spot = times ? whereInDay(times, now) : null;
  const afterIsha = times !== null && now >= times.isha;
  const nextAt = !times || !spot
    ? null
    : afterIsha
      ? (tomorrow.times?.fajr ?? null)
      : times[spot.next];

  const support = reminderSupport();
  const showReminderCard =
    !s.reminders &&
    !s.hideReminderCard &&
    s.place !== null &&
    (support === "ask" || support === "ok" || reminderNote !== null);

  async function turnOnReminders() {
    const result = await askForReminders();
    if (result === "ok") {
      setState({ reminders: true });
      setReminderNote(null);
    } else {
      setReminderNote(
        "Your browser said no. You can allow reminders for this site in your browser settings.",
      );
    }
  }

  return (
    <div className="px-5 pt-[calc(20px+env(safe-area-inset-top))]">
      <header>
        <h1 className="text-[26px] leading-tight font-semibold tracking-tight">
          Salam, {firstName}
        </h1>
        <p className="mt-1 text-[15px] text-muted">{longDate(today)}</p>
        {times && <p className="text-[14px] text-muted">{times.hijri}</p>}
      </header>

      <section className="mt-5 rounded-[28px] bg-hero px-5 pt-4 pb-5 text-hero-ink">
        {times && spot ? (
          <>
            <SunArc
              times={times}
              now={now}
              done={log}
              next={afterIsha ? null : spot.next}
            />
            <div className="mt-3 flex items-end justify-between gap-4">
              <div>
                <p className="text-[14px] opacity-65">Next prayer</p>
                <p className="num mt-1 text-[44px] leading-none">
                  {PRAYER_NAME[spot.next]}
                </p>
              </div>
              {nextAt !== null && (
                <div className="pb-1 text-right">
                  <p className="text-[22px] font-semibold">
                    {clockTime(nextAt, times.tz)}
                  </p>
                  <p className="text-[14px] opacity-65">
                    {afterIsha ? "tomorrow" : waitText(nextAt - now)}
                  </p>
                </div>
              )}
            </div>
          </>
        ) : status === "loading" ? (
          <p className="py-10 text-center text-[16px] opacity-70">
            Getting your prayer times...
          </p>
        ) : status === "error" ? (
          <div className="py-6 text-center">
            <p className="text-[16px]">{error}</p>
            <button
              type="button"
              onClick={retry}
              className="mt-4 h-11 rounded-full bg-hero-ink px-6 text-[15px] font-semibold text-hero"
            >
              Try again
            </button>
          </div>
        ) : (
          <div className="py-6 text-center">
            <p className="text-[16px]">Tell us where you are to see prayer times.</p>
            <Link
              href="/settings"
              className="mt-4 inline-grid h-11 place-items-center rounded-full bg-hero-ink px-6 text-[15px] font-semibold text-hero"
            >
              Set my place
            </Link>
          </div>
        )}
      </section>

      <section className="mt-7">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-[18px] font-semibold">Did you pray?</h2>
          <p className="text-[15px] text-muted">
            {doneCount} of {prayers.length} done
          </p>
        </div>
        <div className="flex flex-col gap-2">
          {prayers.map((p) => {
            const start = times ? (p === "witr" ? times.isha : times[p]) : null;
            const end = times ? endOf(p, times) : null;
            const started = start === null || now >= start;
            const over = end !== null && now >= end;
            const done = !!log[p];
            const isNow = started && !over && times !== null && p !== "witr";
            let detail: string | undefined;
            if (times && start !== null) {
              detail =
                p === "witr"
                  ? "After Isha"
                  : p === "fajr"
                    ? `${clockTime(start, times.tz)} until ${clockTime(times.sunrise, times.tz)}`
                    : clockTime(start, times.tz);
            }
            return (
              <PrayerRow
                key={p}
                name={PRAYER_NAME[p]}
                detail={detail}
                done={done}
                locked={!started && !done}
                highlight={isNow && !done}
                tag={
                  done
                    ? undefined
                    : isNow
                      ? { text: "Now", tone: "now" }
                      : over
                        ? { text: "Not ticked", tone: "late" }
                        : undefined
                }
                onToggle={() => togglePrayer(today, p)}
              />
            );
          })}
        </div>
        <p className="mt-3 px-1 text-[14px] leading-relaxed text-muted">
          Tap the circle when you have prayed. If a prayer is still not ticked when the day
          ends, it is added to your missed prayers.
        </p>
      </section>

      {showReminderCard && (
        <section className="mt-6 rounded-[24px] border-[1.5px] border-line p-5">
          <h2 className="text-[17px] font-semibold">Want a reminder at prayer time?</h2>
          <p className="mt-1 text-[15px] leading-relaxed text-muted">
            {pushPossible()
              ? "We can tell you when each prayer starts, even when the app is closed."
              : "We can tell you when each prayer starts. This works while the app is open."}
          </p>
          {reminderNote && <p className="mt-3 text-[15px] text-warn">{reminderNote}</p>}
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={turnOnReminders}
              className="h-11 flex-1 rounded-full bg-ink px-4 text-[15px] font-semibold text-bg disabled:opacity-40"
            >
              Turn on
            </button>
            <button
              type="button"
              onClick={() => setState({ hideReminderCard: true })}
              className="h-11 flex-1 rounded-full border-[1.5px] border-line px-4 text-[15px] font-semibold"
            >
              No thanks
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
