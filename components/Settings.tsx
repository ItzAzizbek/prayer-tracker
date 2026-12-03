"use client";

import { useRef, useState, type ReactNode } from "react";
import { dateKey } from "@/lib/dates";
import { sendTestPush, stopPush } from "@/lib/push";
import { askForReminders, reminderSupport } from "@/lib/reminders";
import { getState, normalize, setState, useAppState, useNow, wipeEverything } from "@/lib/store";
import { METHODS, placeLabel, useDayTimes } from "@/lib/times";
import PlacePicker from "./PlacePicker";
import { Choice, PrimaryButton, QuietButton, Sheet, Switch } from "./ui";

export default function Settings() {
  const s = useAppState();
  const today = dateKey(new Date(useNow()));
  const { times } = useDayTimes(s.place, s.asr, s.method, today);
  const [placeOpen, setPlaceOpen] = useState(false);
  const [wipeOpen, setWipeOpen] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [testNote, setTestNote] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const support = reminderSupport();

  async function setReminders(on: boolean) {
    if (!on) {
      setState({ reminders: false });
      return;
    }
    const result = await askForReminders();
    setState({ reminders: result === "ok" });
  }

  async function testReminder() {
    setTesting(true);
    setTestNote(null);
    const result = await sendTestPush();
    setTesting(false);
    setTestNote(
      result === "sent"
        ? "Sent. It should show up in a few seconds."
        : result === "wait"
          ? "Wait a few seconds, then try again."
          : "That did not work. Try again in a bit.",
    );
  }

  async function deleteEverything() {
    // Take this phone off the server's list first, then clear the phone.
    await stopPush();
    wipeEverything();
  }

  function saveCopy() {
    const blob = new Blob([JSON.stringify(getState(), null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `five-copy-${today}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setNote("Saved. Keep that file somewhere safe.");
  }

  async function bringBack(file: File | undefined) {
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data || typeof data !== "object" || data.v !== 1 || !data.startDate) {
        throw new Error("bad file");
      }
      // A copy can come from another phone, so this phone signs up for reminders afresh.
      setState(() => ({ ...normalize(data), ready: true, pushOn: false }));
      setNote("Done. Your prayers are back.");
    } catch {
      setNote("That file does not look right. Pick a copy you saved from this app.");
    }
  }

  return (
    <div className="px-5 pt-[calc(20px+env(safe-area-inset-top))]">
      <h1 className="text-[26px] font-semibold tracking-tight">Settings</h1>

      <Group title="You">
        <label className="block">
          <span className="mb-2 block text-[15px] text-muted">Your name</span>
          <input
            className="field"
            autoComplete="name"
            value={s.name}
            onChange={(e) => setState({ name: e.target.value })}
          />
        </label>
      </Group>

      <Group title="Prayer times">
        <Row
          title="Your place"
          text={placeLabel(s.place)}
          action={
            <button
              type="button"
              onClick={() => setPlaceOpen(true)}
              className="h-10 rounded-full border-[1.5px] border-line px-4 text-[15px] font-semibold"
            >
              Change
            </button>
          }
        />
        <Divider />
        <div>
          <div className="text-[16px] font-semibold">When Asr starts</div>
          <p className="mt-0.5 mb-3 text-[14px] text-muted">Hanafi starts Asr later.</p>
          <Choice
            label="When Asr starts"
            value={s.asr}
            onChange={(asr) => setState({ asr })}
            options={[
              { value: "standard", label: "Standard" },
              { value: "hanafi", label: "Hanafi" },
            ]}
          />
        </div>
        <Divider />
        <label className="block">
          <span className="block text-[16px] font-semibold">Whose rules to use</span>
          <span className="mt-0.5 mb-3 block text-[14px] text-muted">
            Different groups work out Fajr and Isha a little differently.
          </span>
          <select
            className="field"
            value={String(s.method)}
            onChange={(e) =>
              setState({
                method: e.target.value === "auto" ? "auto" : Number(e.target.value),
              })
            }
          >
            <option value="auto">Pick the closest one for me</option>
            {METHODS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        <p className="mt-4 text-[14px] leading-relaxed text-muted">
          Times come from{" "}
          <a
            href="https://aladhan.com/prayer-times-api"
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-ink underline underline-offset-2"
          >
            Aladhan
          </a>
          {times?.method ? `. Right now it uses the rules of ${times.method}.` : "."} If
          your mosque shows other times, follow your mosque.
        </p>
      </Group>

      <Group title="Reminders">
        <Row
          title="Remind me at prayer time"
          text={
            support === "none"
              ? "This browser cannot show reminders."
              : support === "blocked"
                ? "Reminders are blocked for this site in your browser settings."
                : "You get a short message when each prayer starts."
          }
          action={
            <Switch
              on={s.reminders && support === "ok"}
              onChange={setReminders}
              label="Remind me at prayer time"
            />
          }
        />
        <p className="mt-4 text-[14px] leading-relaxed text-muted">
          {s.pushOn
            ? "Reminders reach you even when the app is closed."
            : "Reminders only work while this app is open."}{" "}
          On iPhone, first add the app to your Home Screen: tap Share, then Add to Home
          Screen.
        </p>
        {s.pushOn && (
          <div className="mt-4">
            <QuietButton onClick={testReminder} disabled={testing}>
              {testing ? "Sending..." : "Send a test reminder"}
            </QuietButton>
            {testNote && (
              <p role="status" className="mt-3 text-[15px] font-medium">
                {testNote}
              </p>
            )}
          </div>
        )}
      </Group>

      <Group title="Witr">
        <Row
          title="Count Witr too"
          text="Adds Witr to your day and to your missed prayers."
          action={
            <Switch
              on={s.witr}
              label="Count Witr too"
              onChange={(witr) =>
                setState({ witr, witrStart: witr ? (s.witrStart ?? today) : s.witrStart })
              }
            />
          }
        />
      </Group>

      <Group title="Your data">
        <p className="text-[15px] leading-relaxed text-muted">
          Your prayers are saved on this phone only. To get prayer times, your place is
          sent to Aladhan.{" "}
          {s.pushOn
            ? "Because reminders are on, your place and a reminder address for this phone are also kept on this app's server. Turn reminders off to remove them."
            : "Nothing else leaves your phone."}
        </p>
        <div className="mt-4 flex flex-col gap-2">
          <QuietButton onClick={saveCopy}>Save a copy</QuietButton>
          <QuietButton onClick={() => fileInput.current?.click()}>
            Bring back a copy
          </QuietButton>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              bringBack(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <QuietButton tone="warn" onClick={() => setWipeOpen(true)}>
            Delete everything
          </QuietButton>
        </div>
        {note && (
          <p role="status" className="mt-3 text-[15px] font-medium">
            {note}
          </p>
        )}
      </Group>

      <Sheet open={placeOpen} onClose={() => setPlaceOpen(false)} title="Your place">
        <PlacePicker
          place={s.place}
          asr={s.asr}
          method={s.method}
          onPlace={(place) => setState({ place })}
        />
      </Sheet>

      <Sheet open={wipeOpen} onClose={() => setWipeOpen(false)} title="Delete everything?">
        <p className="mb-5 text-[16px] leading-relaxed text-muted">
          This removes your name, your days and your missed prayers from this phone. You
          cannot get them back unless you saved a copy.
        </p>
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={deleteEverything}
            className="h-14 w-full rounded-full bg-warn px-6 text-[17px] font-semibold text-bg"
          >
            Yes, delete everything
          </button>
          <PrimaryButton onClick={() => setWipeOpen(false)}>Keep my data</PrimaryButton>
        </div>
      </Sheet>
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-7">
      <h2 className="mb-2 px-1 text-[14px] font-semibold tracking-wide text-muted uppercase">
        {title}
      </h2>
      <div className="rounded-[24px] bg-surface p-4">{children}</div>
    </section>
  );
}

function Divider() {
  return <div className="my-4 h-px bg-line" />;
}

function Row({
  title,
  text,
  action,
}: {
  title: string;
  text: string;
  action: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <div className="text-[16px] font-semibold">{title}</div>
        <div className="mt-0.5 text-[14px] text-muted">{text}</div>
      </div>
      <div className="shrink-0">{action}</div>
    </div>
  );
}
