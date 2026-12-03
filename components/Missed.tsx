"use client";

import { useEffect, useRef, useState } from "react";
import { dateKey, spanText } from "@/lib/dates";
import { activePrayers, missedSinceStart, owedNow, sumCounts } from "@/lib/owed";
import { addMadeUp, setState, useAppState, useNow } from "@/lib/store";
import { PRAYER_NAME, type Counts, type PrayerKey } from "@/lib/types";
import { CheckIcon, PrimaryButton, Sheet } from "./ui";

const PER_DAY = [1, 2, 3, 5];

export default function Missed() {
  const s = useAppState();
  const today = dateKey(new Date(useNow()));
  const prayers = activePrayers(s);
  const owed = owedNow(s, today);
  const total = sumCounts(owed, prayers);
  const madeUp = sumCounts(s.madeUp, prayers);
  const most = Math.max(...prayers.map((p) => owed[p]));

  const [undo, setUndo] = useState<PrayerKey | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [fixing, setFixing] = useState(false);
  const [draft, setDraft] = useState<Counts>(owed);

  useEffect(() => {
    return () => {
      if (undoTimer.current) clearTimeout(undoTimer.current);
    };
  }, []);

  function madeOneUp(p: PrayerKey) {
    addMadeUp(p, 1);
    setUndo(p);
    if (undoTimer.current) clearTimeout(undoTimer.current);
    undoTimer.current = setTimeout(() => setUndo(null), 5000);
  }

  function takeBack() {
    if (!undo) return;
    addMadeUp(undo, -1);
    setUndo(null);
  }

  function saveFix() {
    // Work out the starting number that makes today's total match what was typed.
    const missed = missedSinceStart(s, today);
    const base = { ...s.base };
    for (const p of prayers) {
      base[p] = Math.max(0, Math.round(draft[p]) || 0) - missed[p] + s.madeUp[p];
    }
    setState({ base });
    setFixing(false);
  }

  return (
    <div className="px-5 pt-[calc(20px+env(safe-area-inset-top))]">
      <h1 className="text-[26px] font-semibold tracking-tight">Missed prayers</h1>

      <section className="mt-5 rounded-[28px] bg-hero px-5 py-6 text-hero-ink">
        <p className="text-[14px] opacity-65">Prayers you owe</p>
        <p className="num mt-1 text-[64px] leading-none">{total.toLocaleString("en-US")}</p>
        <p className="mt-3 text-[15px] leading-relaxed opacity-75">
          {total === 0
            ? "You owe nothing. Alhamdulillah."
            : madeUp > 0
              ? `You have made up ${madeUp.toLocaleString("en-US")} so far. Keep going.`
              : "Each time you make one up, tap its button below."}
        </p>
      </section>

      <section className="mt-6 flex flex-col gap-2">
        {prayers.map((p) => (
          <div
            key={p}
            className="endrow"
          >
            <div className="min-w-0 flex-1">
              <div className="text-[15px] text-muted">{PRAYER_NAME[p]}</div>
              <div className="num mt-0.5 text-[28px] leading-none">
                {owed[p].toLocaleString("en-US")}
              </div>
            </div>
            {owed[p] > 0 ? (
              <button
                type="button"
                onClick={() => madeOneUp(p)}
                aria-label={`I made up one ${PRAYER_NAME[p]}`}
                className="ctl bg-accent px-5 text-[15px] font-semibold text-on-accent transition active:scale-95"
              >
                I made one up
              </button>
            ) : (
              <span className="ctl flex items-center gap-1.5 bg-accent-soft px-4 text-[15px] font-semibold text-accent">
                <CheckIcon size={18} /> All done
              </span>
            )}
          </div>
        ))}
      </section>

      {total > 0 && (
        <section className="mt-6 rounded-[24px] border-[1.5px] border-line p-5">
          <h2 className="text-[17px] font-semibold">How long will it take?</h2>
          <p className="mt-1 text-[15px] text-muted">
            Pick how many of each prayer you will make up every day.
          </p>
          <div className="mt-4 flex gap-2" role="radiogroup" aria-label="Prayers made up per day">
            {PER_DAY.map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={s.perDay === n}
                onClick={() => setState({ perDay: n })}
                className={`num h-14 flex-1 rounded-2xl text-[22px] transition ${
                  s.perDay === n
                    ? "bg-ink text-bg"
                    : "border-[1.5px] border-line text-ink"
                }`}
              >
                {n}
              </button>
            ))}
          </div>
          <p className="mt-4 text-[17px] leading-snug">
            You will be done in{" "}
            <span className="font-semibold">{spanText(Math.ceil(most / s.perDay))}</span>.
          </p>
          <p className="mt-1 text-[14px] text-muted">
            This only holds if you do not miss any new ones.
          </p>
        </section>
      )}

      <button
        type="button"
        onClick={() => {
          setDraft(owed);
          setFixing(true);
        }}
        className="mt-5 h-12 w-full rounded-full text-[15px] font-semibold text-muted underline underline-offset-4"
      >
        These numbers look wrong
      </button>

      <Sheet open={fixing} onClose={() => setFixing(false)} title="Fix the numbers">
        <p className="mb-4 text-[15px] leading-relaxed text-muted">
          Type how many of each prayer you owe today.
        </p>
        <div className="flex flex-col gap-2">
          {prayers.map((p) => (
            <label
              key={p}
              className="flex items-center justify-between gap-3 rounded-[20px] bg-surface py-2 pr-2 pl-4"
            >
              <span className="text-[17px] font-semibold">{PRAYER_NAME[p]}</span>
              <input
                className="field !h-11 !w-28 !rounded-xl text-right"
                type="number"
                inputMode="numeric"
                min={0}
                value={draft[p]}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    [p]: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                  })
                }
              />
            </label>
          ))}
        </div>
        <div className="mt-5">
          <PrimaryButton onClick={saveFix}>Save</PrimaryButton>
        </div>
      </Sheet>

      {undo && (
        <div
          role="status"
          className="rise fixed inset-x-0 bottom-[calc(100px+env(safe-area-inset-bottom))] z-40 mx-auto flex w-[calc(100%-40px)] max-w-[440px] items-center justify-between gap-3 rounded-full bg-ink py-2 pr-2 pl-5 text-bg shadow-lg"
        >
          <span className="text-[15px]">One {PRAYER_NAME[undo]} made up.</span>
          <button
            type="button"
            onClick={takeBack}
            className="h-10 rounded-full bg-bg/15 px-4 text-[15px] font-semibold"
          >
            Undo
          </button>
        </div>
      )}
    </div>
  );
}
