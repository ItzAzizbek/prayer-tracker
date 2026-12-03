"use client";

import { useEffect, type ReactNode } from "react";

export function Mark({ size = 40 }: { size?: number }) {
  // Five dots on the path the sun takes across the day.
  const dots = [0.04, 0.28, 0.5, 0.72, 0.96].map((f) => {
    const a = Math.PI * f;
    return { x: 24 - 17 * Math.cos(a), y: 33 - 20 * Math.sin(a) };
  });
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      {dots.map((d, i) => (
        <circle key={i} cx={d.x} cy={d.y} r={i === 2 ? 4.2 : 3.2} fill="currentColor" />
      ))}
    </svg>
  );
}

export function Splash() {
  return (
    <div className="grid min-h-dvh place-items-center text-muted">
      <Mark size={56} />
    </div>
  );
}

export function PrimaryButton({
  children,
  onClick,
  disabled,
  type = "button",
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  type?: "button" | "submit";
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className="h-14 w-full rounded-full bg-ink px-6 text-[17px] font-semibold text-bg transition active:scale-[0.98] disabled:opacity-30"
    >
      {children}
    </button>
  );
}

export function QuietButton({
  children,
  onClick,
  disabled,
  tone = "ink",
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  tone?: "ink" | "warn";
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`h-12 w-full rounded-full border-[1.5px] border-line px-5 text-[16px] font-semibold transition active:scale-[0.98] disabled:opacity-40 ${
        tone === "warn" ? "text-warn" : "text-ink"
      }`}
    >
      {children}
    </button>
  );
}

export function Choice<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="flex rounded-full border-[1.5px] border-line bg-surface p-1"
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={`h-11 flex-1 rounded-full px-2 text-[15px] font-semibold transition ${
              on ? "bg-ink text-bg" : "text-muted"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Switch({
  on,
  onChange,
  label,
}: {
  on: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative h-8 w-[52px] shrink-0 rounded-full transition-colors ${
        on ? "bg-accent" : "bg-line"
      }`}
    >
      <span
        className={`absolute top-1 left-1 size-6 rounded-full bg-white shadow-sm transition-transform ${
          on ? "translate-x-5" : ""
        }`}
      />
    </button>
  );
}

export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = before;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="fade absolute inset-0 bg-black/45"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="sheet-up relative max-h-[88dvh] w-full max-w-[480px] overflow-y-auto rounded-t-[28px] bg-bg px-5 pt-3 pb-[calc(24px+env(safe-area-inset-bottom))]"
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line" />
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 className="text-[20px] font-semibold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="-mr-2 h-10 rounded-full px-3 text-[15px] font-semibold text-muted"
          >
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function CheckIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M4.5 10.5 8.2 14l7.3-8"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** One prayer line with a big round button to mark it as prayed. */
export function PrayerRow({
  name,
  detail,
  done,
  locked,
  highlight,
  tag,
  onToggle,
}: {
  name: string;
  detail?: string;
  done: boolean;
  locked?: boolean;
  highlight?: boolean;
  tag?: { text: string; tone: "now" | "late" };
  onToggle: () => void;
}) {
  return (
    // The row's shape and the even gap around the tick live in globals.css (.endrow).
    <div className={`endrow ${highlight ? "ring-[1.5px] ring-ink" : ""}`}>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 leading-tight">
          <span className={`text-[18px] font-semibold ${locked ? "text-muted" : ""}`}>
            {name}
          </span>
          {tag && (
            <span
              className={`rounded-full px-2 py-0.5 text-[12px] font-semibold ${
                tag.tone === "now" ? "bg-ink text-bg" : "bg-warn-soft text-warn"
              }`}
            >
              {tag.text}
            </span>
          )}
        </div>
        {detail && (
          <div className="mt-0.5 truncate text-[15px] leading-tight text-muted">{detail}</div>
        )}
      </div>
      <button
        type="button"
        onClick={onToggle}
        disabled={locked}
        aria-pressed={done}
        aria-label={done ? `${name} is marked as prayed. Tap to undo.` : `Mark ${name} as prayed`}
        className={`ctl ctl-round grid place-items-center border-[1.5px] transition active:scale-90 ${
          done
            ? "border-accent bg-accent text-on-accent"
            : locked
              ? "border-dashed border-line text-transparent"
              : "border-muted/50 text-transparent"
        }`}
      >
        <CheckIcon size={22} />
      </button>
    </div>
  );
}
