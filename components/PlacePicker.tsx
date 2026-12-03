"use client";

import { useState } from "react";
import { clockTime, dateKey, monthKey } from "@/lib/dates";
import { loadMonth, placeLabel, TimesError } from "@/lib/times";
import type { AppState, Place } from "@/lib/types";
import { PrimaryButton } from "./ui";

type Status =
  | { kind: "idle" }
  | { kind: "busy"; what: "phone" | "city" }
  | { kind: "error"; msg: string }
  | { kind: "found"; msg: string };

export default function PlacePicker({
  place,
  asr,
  method,
  onPlace,
}: {
  place: Place | null;
  asr: AppState["asr"];
  method: AppState["method"];
  onPlace: (p: Place) => void;
}) {
  const [city, setCity] = useState(place?.kind === "city" ? place.city : "");
  const [country, setCountry] = useState(place?.kind === "city" ? place.country : "");
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const busy = status.kind === "busy";

  async function check(next: Place) {
    try {
      const today = dateKey(new Date());
      const month = await loadMonth(next, asr, method, monthKey(today));
      const t = month[today];
      onPlace(next);
      setStatus({
        kind: "found",
        msg: t
          ? `Got it. Zuhr today is at ${clockTime(t.dhuhr, t.tz)}.`
          : "Got it. Your prayer times are ready.",
      });
    } catch (e) {
      setStatus({
        kind: "error",
        msg:
          e instanceof TimesError
            ? e.message
            : "Something went wrong. Please try again.",
      });
    }
  }

  function fromPhone() {
    if (!("geolocation" in navigator)) {
      setStatus({
        kind: "error",
        msg: "This phone cannot tell us where it is. Type your city below.",
      });
      return;
    }
    setStatus({ kind: "busy", what: "phone" });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        // Two decimals is about one kilometre. That is close enough for prayer times.
        check({
          kind: "coords",
          lat: Math.round(pos.coords.latitude * 100) / 100,
          lon: Math.round(pos.coords.longitude * 100) / 100,
        });
      },
      () => {
        setStatus({
          kind: "error",
          msg: "We could not find where you are. Type your city below.",
        });
      },
      { timeout: 15_000, maximumAge: 600_000 },
    );
  }

  function findCity(e: React.FormEvent) {
    e.preventDefault();
    if (!city.trim() || !country.trim()) return;
    setStatus({ kind: "busy", what: "city" });
    check({ kind: "city", city: city.trim(), country: country.trim() });
  }

  return (
    <div className="flex flex-col gap-4">
      {place && status.kind !== "found" && (
        <p className="rounded-2xl bg-accent-soft px-4 py-3 text-[15px]">
          Using now: <span className="font-semibold">{placeLabel(place)}</span>
        </p>
      )}

      <PrimaryButton onClick={fromPhone} disabled={busy}>
        {status.kind === "busy" && status.what === "phone"
          ? "Looking..."
          : "Use where my phone is"}
      </PrimaryButton>

      <div className="flex items-center gap-3 text-[14px] text-muted">
        <span className="h-px flex-1 bg-line" />
        or type it
        <span className="h-px flex-1 bg-line" />
      </div>

      <form onSubmit={findCity} className="flex flex-col gap-3">
        <input
          className="field"
          placeholder="City"
          aria-label="City"
          autoComplete="address-level2"
          value={city}
          onChange={(e) => setCity(e.target.value)}
        />
        <input
          className="field"
          placeholder="Country"
          aria-label="Country"
          autoComplete="country-name"
          value={country}
          onChange={(e) => setCountry(e.target.value)}
        />
        <button
          type="submit"
          disabled={busy || !city.trim() || !country.trim()}
          className="h-12 w-full rounded-full border-[1.5px] border-line px-5 text-[16px] font-semibold transition active:scale-[0.98] disabled:opacity-40"
        >
          {status.kind === "busy" && status.what === "city" ? "Looking..." : "Find my city"}
        </button>
      </form>

      <div aria-live="polite">
        {status.kind === "found" && (
          <p className="rounded-2xl bg-accent-soft px-4 py-3 text-[15px] font-medium">
            {status.msg}
          </p>
        )}
        {status.kind === "error" && (
          <p className="rounded-2xl bg-warn-soft px-4 py-3 text-[15px] font-medium text-warn">
            {status.msg}
          </p>
        )}
      </div>
    </div>
  );
}
