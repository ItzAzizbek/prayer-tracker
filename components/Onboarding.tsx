"use client";

import { use, useEffect, useState, type ReactNode } from "react";
import { browser } from "react-dom";
import { useRouter } from "next/navigation";
import { dateKey, isDateKey, MONTHS, parseKey } from "@/lib/dates";
import { countsOf, dutyStartKey, estimateMissedDays } from "@/lib/owed";
import { setState, useAppState, useNow } from "@/lib/store";
import {
  DAILY,
  DEFAULT_STATE,
  PRAYER_NAME,
  ZERO_COUNTS,
  type AppState,
  type Counts,
  type Gap,
  type HistoryMode,
  type Place,
  type PrayerKey,
  type Share,
} from "@/lib/types";
import PlacePicker from "./PlacePicker";
import { Choice, Mark, PrimaryButton, Splash, Switch } from "./ui";

const LAST_STEP = 6;

function newGap(fromY: number, fromM: number, toY: number, toM: number): Gap {
  return {
    id: Math.random().toString(36).slice(2),
    fromY,
    fromM,
    toY,
    toM,
    share: 1,
  };
}

function gapIsBackwards(g: Gap): boolean {
  return g.toY * 12 + g.toM < g.fromY * 12 + g.fromM;
}

export default function Onboarding() {
  use(browser("The setup reads what is saved on this phone."));

  const saved = useAppState();
  const router = useRouter();
  const today = dateKey(new Date(useNow()));

  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [dutyAge, setDutyAge] = useState(12);
  const [mode, setMode] = useState<HistoryMode | null>(null);
  const [gaps, setGaps] = useState<Gap[]>([]);
  const [place, setPlace] = useState<Place | null>(null);
  const [asr, setAsr] = useState<AppState["asr"]>("standard");
  const [witr, setWitr] = useState(false);
  const [edited, setEdited] = useState<Counts | null>(null);

  useEffect(() => {
    if (saved.ready) router.replace("/");
  }, [saved.ready, router]);

  if (saved.ready) return <Splash />;

  const firstName = name.trim().split(/\s+/)[0] ?? "";
  const birthOk =
    isDateKey(birthDate) && birthDate <= today && birthDate >= "1900-01-01";
  const dutyStart = birthOk ? dutyStartKey(birthDate, dutyAge) : today;
  const dutyYear = Math.min(parseKey(dutyStart).getFullYear(), parseKey(today).getFullYear());
  const thisYear = parseKey(today).getFullYear();
  const thisMonth = parseKey(today).getMonth() + 1;
  const years: number[] = [];
  for (let y = dutyYear; y <= thisYear; y++) years.push(y);

  const days = estimateMissedDays({
    birthDate: birthOk ? birthDate : "",
    dutyAge,
    mode: mode ?? "none",
    gaps: gaps.filter((g) => !gapIsBackwards(g)),
    endKey: today,
  });
  const counts = edited ?? countsOf(days, true);
  const shown: PrayerKey[] = witr ? [...DAILY, "witr"] : [...DAILY];
  const total = shown.reduce((n, p) => n + counts[p], 0);

  const canGoOn =
    step === 0 ||
    (step === 1 && name.trim().length > 1) ||
    (step === 2 && birthOk) ||
    step === 3 ||
    (step === 4 &&
      mode !== null &&
      (mode !== "some" || (gaps.length > 0 && !gaps.some(gapIsBackwards)))) ||
    step === 5 ||
    step === 6;

  function pickMode(m: HistoryMode) {
    setMode(m);
    setEdited(null);
    if (m === "some" && gaps.length === 0) {
      setGaps([
        newGap(dutyYear, parseKey(dutyStart).getMonth() + 1, thisYear, thisMonth),
      ]);
    }
  }

  function changeGap(id: string, patch: Partial<Gap>) {
    setEdited(null);
    setGaps((list) => list.map((g) => (g.id === id ? { ...g, ...patch } : g)));
  }

  function finish() {
    const base: Counts = { ...ZERO_COUNTS };
    for (const p of shown) base[p] = Math.max(0, Math.round(counts[p]) || 0);
    setState({
      ...DEFAULT_STATE,
      ready: true,
      name: name.trim(),
      birthDate,
      dutyAge,
      startDate: today,
      base,
      witr,
      witrStart: witr ? today : null,
      place,
      asr,
    });
    router.replace("/");
  }

  function next() {
    if (!canGoOn) return;
    if (step === LAST_STEP) finish();
    else setStep(step + 1);
  }

  return (
    <div
      className="mx-auto flex min-h-dvh max-w-[480px] flex-col px-5 pt-[calc(12px+env(safe-area-inset-top))]"
    >
      <header className="flex h-12 items-center gap-3">
        {step > 0 && (
          <>
            <button
              type="button"
              onClick={() => setStep(step - 1)}
              aria-label="Go back"
              className="-ml-2 grid size-11 place-items-center rounded-full text-ink"
            >
              <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">
                <path
                  d="M13.5 4.5 7 11l6.5 6.5"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
            <div
              className="h-1.5 flex-1 overflow-hidden rounded-full bg-line"
              role="progressbar"
              aria-label="How far along you are"
              aria-valuemin={1}
              aria-valuemax={LAST_STEP}
              aria-valuenow={step}
            >
              <div
                className="h-full rounded-full bg-ink transition-[width] duration-300"
                style={{ width: `${(step / LAST_STEP) * 100}%` }}
              />
            </div>
            <span className="w-10 text-right text-[14px] text-muted">
              {step} of {LAST_STEP}
            </span>
          </>
        )}
      </header>

      <main key={step} className="rise flex flex-1 flex-col pt-6 pb-6">
        {step === 0 && (
          <div className="flex flex-1 flex-col justify-center">
            <div className="text-ink">
              <Mark size={72} />
            </div>
            <h1 className="num mt-6 text-[60px] leading-none">Five</h1>
            <p className="mt-5 text-[20px] leading-snug">
              Five prayers a day. Tick each one when you pray it.
            </p>
            <p className="mt-3 text-[17px] leading-relaxed text-muted">
              If you miss one, we keep count for you. Then you can make them up one by
              one.
            </p>
          </div>
        )}

        {step === 1 && (
          <Step title="What is your name?" hint="Type your full name.">
            <input
              className="field"
              autoFocus
              autoComplete="name"
              placeholder="Your full name"
              aria-label="Your full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") next();
              }}
              enterKeyHint="next"
            />
          </Step>
        )}

        {step === 2 && (
          <Step
            title={`Salam, ${firstName}. When were you born?`}
            hint="We use this to work out how long you have had to pray."
          >
            <input
              className="field"
              type="date"
              aria-label="Your birthday"
              max={today}
              min="1900-01-01"
              value={birthDate}
              onChange={(e) => {
                setBirthDate(e.target.value);
                setEdited(null);
              }}
            />
            {birthDate && !birthOk && (
              <p className="mt-3 text-[15px] text-warn">
                That day does not look right. Please check it.
              </p>
            )}
          </Step>
        )}

        {step === 3 && (
          <Step
            title="How old were you when prayer became a must for you?"
            hint="This is the age you began to grow up. For most people it is between 9 and 15. If you are not sure, ask an imam."
          >
            <div className="flex items-center justify-between rounded-[24px] bg-surface p-3">
              <RoundButton
                label="One year younger"
                disabled={dutyAge <= 7}
                onClick={() => {
                  setDutyAge(dutyAge - 1);
                  setEdited(null);
                }}
              >
                <path d="M6 12h12" />
              </RoundButton>
              <div className="text-center">
                <div className="num text-[64px] leading-none">{dutyAge}</div>
                <div className="mt-1 text-[15px] text-muted">years old</div>
              </div>
              <RoundButton
                label="One year older"
                disabled={dutyAge >= 20}
                onClick={() => {
                  setDutyAge(dutyAge + 1);
                  setEdited(null);
                }}
              >
                <path d="M6 12h12M12 6v12" />
              </RoundButton>
            </div>
          </Step>
        )}

        {step === 4 && (
          <Step
            title={`Since you were ${dutyAge}, did you pray every day?`}
            hint="Be honest. Only you can see this."
          >
            <div className="flex flex-col gap-3">
              <Option
                on={mode === "none"}
                onClick={() => pickMode("none")}
                title="Yes, every day"
                text="I did not miss any."
              />
              <Option
                on={mode === "some"}
                onClick={() => pickMode("some")}
                title="I missed some of the time"
                text="There were times I did not pray."
              />
              <Option
                on={mode === "all"}
                onClick={() => pickMode("all")}
                title="No, I did not pray"
                text="I am starting now."
              />
            </div>

            {mode === "some" && (
              <div className="mt-7">
                <h2 className="text-[18px] font-semibold">When did you not pray?</h2>
                <p className="mt-1 text-[15px] text-muted">
                  A good guess is fine. You can fix the numbers later.
                </p>
                <div className="mt-4 flex flex-col gap-3">
                  {gaps.map((g, i) => (
                    <div key={g.id} className="rounded-[20px] bg-surface p-4">
                      <div className="mb-3 flex items-center justify-between">
                        <span className="text-[15px] font-semibold">Time {i + 1}</span>
                        {gaps.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              setEdited(null);
                              setGaps(gaps.filter((x) => x.id !== g.id));
                            }}
                            className="h-9 rounded-full px-3 text-[14px] font-semibold text-warn"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      <MonthYear
                        label="From"
                        month={g.fromM}
                        year={g.fromY}
                        years={years}
                        onChange={(m, y) => changeGap(g.id, { fromM: m, fromY: y })}
                      />
                      <div className="h-3" />
                      <MonthYear
                        label="To"
                        month={g.toM}
                        year={g.toY}
                        years={years}
                        onChange={(m, y) => changeGap(g.id, { toM: m, toY: y })}
                      />
                      {gapIsBackwards(g) && (
                        <p className="mt-2 text-[14px] text-warn">
                          The end must come after the start.
                        </p>
                      )}
                      <div className="mt-4 mb-2 text-[14px] text-muted">
                        How many prayers did you miss then?
                      </div>
                      <Choice<"1" | "0.5" | "0.25">
                        label="How many prayers did you miss then?"
                        value={String(g.share) as "1" | "0.5" | "0.25"}
                        onChange={(v) => changeGap(g.id, { share: Number(v) as Share })}
                        options={[
                          { value: "1", label: "All" },
                          { value: "0.5", label: "About half" },
                          { value: "0.25", label: "A few" },
                        ]}
                      />
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEdited(null);
                    setGaps([...gaps, newGap(thisYear, 1, thisYear, thisMonth)]);
                  }}
                  className="mt-3 h-12 w-full rounded-full border-[1.5px] border-dashed border-muted/50 text-[16px] font-semibold"
                >
                  Add another time
                </button>
              </div>
            )}
          </Step>
        )}

        {step === 5 && (
          <Step
            title="Where are you?"
            hint="Prayer times change from place to place. We need yours to show the right times."
          >
            <PlacePicker place={place} asr={asr} method="auto" onPlace={setPlace} />
            <div className="mt-7">
              <h2 className="text-[16px] font-semibold">When does Asr start for you?</h2>
              <p className="mt-1 mb-3 text-[15px] text-muted">
                Hanafi starts Asr later. If you are not sure, pick Standard.
              </p>
              <Choice
                label="When does Asr start for you?"
                value={asr}
                onChange={setAsr}
                options={[
                  { value: "standard", label: "Standard" },
                  { value: "hanafi", label: "Hanafi" },
                ]}
              />
            </div>
          </Step>
        )}

        {step === 6 && (
          <Step
            title={total === 0 ? "You owe no prayers" : "Here is what you owe"}
            hint={
              total === 0
                ? "That is great. From today we help you keep it that way."
                : "This is our best guess. Change any number that looks wrong."
            }
          >
            <div className="rounded-[24px] bg-hero px-5 py-6 text-hero-ink">
              <div className="text-[15px] opacity-70">Missed prayers</div>
              <div className="num mt-1 text-[56px] leading-none">
                {total.toLocaleString("en-US")}
              </div>
            </div>
            <div className="mt-3 flex flex-col gap-2">
              {shown.map((p) => (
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
                    value={counts[p]}
                    onChange={(e) =>
                      setEdited({
                        ...counts,
                        [p]: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                      })
                    }
                  />
                </label>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between gap-4 rounded-[18px] bg-surface px-4 py-3">
              <div>
                <div className="text-[16px] font-semibold">Count Witr too</div>
                <div className="text-[14px] text-muted">
                  Turn this on if you make up Witr as well.
                </div>
              </div>
              <Switch on={witr} onChange={setWitr} label="Count Witr too" />
            </div>
          </Step>
        )}
      </main>

      <footer className="sticky bottom-0 -mx-5 bg-gradient-to-t from-bg from-70% to-transparent px-5 pt-6 pb-[calc(20px+env(safe-area-inset-bottom))]">
        <PrimaryButton onClick={next} disabled={!canGoOn}>
          {step === 0
            ? "Get started"
            : step === 5 && !place
              ? "Skip for now"
              : step === LAST_STEP
                ? "Start"
                : "Next"}
        </PrimaryButton>
      </footer>
    </div>
  );
}

function Step({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <h1 className="text-[28px] leading-tight font-semibold tracking-tight">{title}</h1>
      {hint && <p className="mt-2 text-[16px] leading-relaxed text-muted">{hint}</p>}
      <div className="mt-7">{children}</div>
    </div>
  );
}

function RoundButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="grid size-16 place-items-center rounded-full border-[1.5px] border-line bg-bg transition active:scale-90 disabled:opacity-30"
    >
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        aria-hidden="true"
      >
        {children}
      </svg>
    </button>
  );
}

function Option({
  on,
  onClick,
  title,
  text,
}: {
  on: boolean;
  onClick: () => void;
  title: string;
  text: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`flex items-center gap-4 rounded-[20px] bg-surface px-4 py-4 text-left transition ${
        on ? "ring-2 ring-ink" : "ring-1 ring-line"
      }`}
    >
      <span
        className={`grid size-6 shrink-0 place-items-center rounded-full border-2 ${
          on ? "border-ink" : "border-muted/50"
        }`}
      >
        {on && <span className="size-3 rounded-full bg-ink" />}
      </span>
      <span>
        <span className="block text-[17px] font-semibold">{title}</span>
        <span className="block text-[15px] text-muted">{text}</span>
      </span>
    </button>
  );
}

function MonthYear({
  label,
  month,
  year,
  years,
  onChange,
}: {
  label: string;
  month: number;
  year: number;
  years: number[];
  onChange: (month: number, year: number) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-11 text-[15px] text-muted">{label}</span>
      <select
        className="field !h-12 min-w-0 flex-1 !pr-8 !pl-3 !text-[16px]"
        aria-label={`${label} month`}
        value={month}
        onChange={(e) => onChange(Number(e.target.value), year)}
      >
        {MONTHS.map((m, i) => (
          <option key={m} value={i + 1}>
            {m}
          </option>
        ))}
      </select>
      <select
        className="field !h-12 !w-[88px] !pr-8 !pl-3 !text-[16px]"
        aria-label={`${label} year`}
        value={year}
        onChange={(e) => onChange(month, Number(e.target.value))}
      >
        {years.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>
    </div>
  );
}
