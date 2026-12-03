"use client";

import { useState } from "react";
import {
  dateKey,
  daysInMonth,
  keyFromParts,
  longDate,
  monthKey,
  MONTHS,
} from "@/lib/dates";
import { activePrayers, prayedCount } from "@/lib/owed";
import { togglePrayer, useAppState, useNow } from "@/lib/store";
import { PRAYER_NAME } from "@/lib/types";
import { CheckIcon, PrayerRow, Sheet } from "./ui";

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

function shiftMonth(ym: string, by: number): string {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(y, m - 1 + by, 1);
  return monthKey(dateKey(d));
}

export default function Days() {
  const s = useAppState();
  const today = dateKey(new Date(useNow()));
  const prayers = activePrayers(s);
  const [ym, setYm] = useState(monthKey(today));
  const [open, setOpen] = useState<string | null>(null);

  const [year, month] = ym.split("-").map(Number);
  const count = daysInMonth(year, month);
  // Monday is the first column.
  const lead = (new Date(year, month - 1, 1).getDay() + 6) % 7;
  const firstMonth = monthKey(s.startDate || today);
  const tracked = (key: string) => key >= s.startDate && key <= today;

  let prayed = 0;
  let possible = 0;
  const cells: { key: string; day: number }[] = [];
  for (let d = 1; d <= count; d++) {
    const key = keyFromParts(year, month, d);
    cells.push({ key, day: d });
    if (tracked(key)) {
      prayed += prayedCount(s, key);
      possible += prayers.length;
    }
  }

  const openLog = open ? (s.log[open] ?? {}) : {};

  return (
    <div className="px-5 pt-[calc(20px+env(safe-area-inset-top))]">
      <h1 className="text-[26px] font-semibold tracking-tight">Your days</h1>

      <div className="mt-5 flex items-center justify-between">
        <ArrowButton
          label="Month before"
          flip
          disabled={ym <= firstMonth}
          onClick={() => setYm(shiftMonth(ym, -1))}
        />
        <div className="text-center">
          <div className="text-[18px] font-semibold">
            {MONTHS[month - 1]} {year}
          </div>
          {possible > 0 && (
            <div className="text-[14px] text-muted">
              {prayed} of {possible} prayed
            </div>
          )}
        </div>
        <ArrowButton
          label="Month after"
          disabled={ym >= monthKey(today)}
          onClick={() => setYm(shiftMonth(ym, 1))}
        />
      </div>

      <div className="mt-5 grid grid-cols-7 gap-1.5 text-center">
        {WEEKDAYS.map((w, i) => (
          <div key={i} className="pb-1 text-[13px] font-medium text-muted">
            {w}
          </div>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <div key={`lead-${i}`} />
        ))}
        {cells.map(({ key, day }) => {
          const on = tracked(key);
          const n = on ? prayedCount(s, key) : 0;
          const full = on && n === prayers.length;
          const isToday = key === today;
          const none = on && n === 0 && !isToday;
          const look = !on
            ? "text-muted/40"
            : full
              ? "bg-accent text-on-accent"
              : n > 0
                ? "bg-accent-soft text-ink"
                : none
                  ? "bg-warn-soft text-warn"
                  : "bg-surface text-ink";
          return (
            <button
              key={key}
              type="button"
              disabled={!on}
              onClick={() => setOpen(key)}
              aria-label={
                on
                  ? `${longDate(key)}. ${n} of ${prayers.length} prayed.`
                  : longDate(key)
              }
              className={`flex aspect-square flex-col items-center justify-center rounded-2xl transition active:scale-95 ${look} ${
                isToday ? "ring-2 ring-ink" : ""
              }`}
            >
              <span className="text-[16px] leading-none font-semibold">{day}</span>
              {on && (
                <span className="mt-1 flex h-3 items-center text-[11px] leading-none font-medium opacity-80">
                  {full ? <CheckIcon size={12} /> : `${n}/${prayers.length}`}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[14px] text-muted">
        <Key className="bg-accent" text="All prayed" />
        <Key className="bg-accent-soft" text="Some prayed" />
        <Key className="bg-warn-soft" text="None prayed" />
      </div>
      <p className="mt-4 text-[14px] leading-relaxed text-muted">
        Tap a day to change it. You started on {longDate(s.startDate || today)}, so days
        before that are not counted.
      </p>

      <Sheet
        open={open !== null}
        onClose={() => setOpen(null)}
        title={open ? longDate(open) : ""}
      >
        <div className="flex flex-col gap-2">
          {open &&
            prayers.map((p) => (
              <PrayerRow
                key={p}
                name={PRAYER_NAME[p]}
                done={!!openLog[p]}
                onToggle={() => togglePrayer(open, p)}
              />
            ))}
        </div>
        <p className="mt-4 text-[14px] leading-relaxed text-muted">
          A prayer you tick here is taken off your missed prayers.
        </p>
      </Sheet>
    </div>
  );
}

function Key({ className, text }: { className: string; text: string }) {
  return (
    <span className="flex items-center gap-2">
      <span className={`size-3.5 rounded-[5px] ${className}`} />
      {text}
    </span>
  );
}

function ArrowButton({
  label,
  onClick,
  disabled,
  flip,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  flip?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="grid size-11 place-items-center rounded-full border-[1.5px] border-line transition active:scale-90 disabled:opacity-25"
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 18 18"
        fill="none"
        aria-hidden="true"
        className={flip ? "rotate-180" : ""}
      >
        <path
          d="m7 3.5 5.5 5.5L7 14.5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
