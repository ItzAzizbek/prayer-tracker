import type { DayTimes } from "@/lib/times";
import { DAILY, type DailyKey } from "@/lib/types";

const W = 320;
const H = 118;
const CX = 160;
const CY = 104;
const RX = 140;
const RY = 88;
const PAD = 0.06;

function point(f: number): { x: number; y: number } {
  const a = Math.PI * (PAD + (1 - 2 * PAD) * f);
  return { x: CX - RX * Math.cos(a), y: CY - RY * Math.sin(a) };
}

function curve(fromF: number, toF: number): string {
  const steps = 36;
  let d = "";
  for (let i = 0; i <= steps; i++) {
    const p = point(fromF + ((toF - fromF) * i) / steps);
    d += `${i === 0 ? "M" : "L"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
  }
  return d;
}

/**
 * The day drawn as the path of the sun, from Fajr on the left to Isha on the right.
 * Each dot is a prayer. The yellow dot is right now.
 */
export default function SunArc({
  times,
  now,
  done,
  next,
}: {
  times: DayTimes;
  now: number;
  done: Partial<Record<DailyKey, boolean>>;
  next: DailyKey | null;
}) {
  const span = times.isha - times.fajr;
  const frac = (t: number) => (t - times.fajr) / span;
  const edge = PAD / (1 - 2 * PAD);
  const nowF = Math.min(1 + edge, Math.max(-edge, frac(now)));
  const sunUp = now >= times.fajr && now <= times.isha;
  const sun = point(nowF);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="block w-full"
      aria-hidden="true"
      fill="none"
    >
      <line
        x1="8"
        x2={W - 8}
        y1={CY}
        y2={CY}
        stroke="currentColor"
        strokeOpacity="0.18"
        strokeDasharray="2 6"
        strokeLinecap="round"
      />
      <path
        d={curve(-edge, 1 + edge)}
        stroke="currentColor"
        strokeOpacity="0.22"
        strokeWidth="1.5"
      />
      {now > times.fajr && (
        <path
          d={curve(-edge, nowF)}
          stroke="currentColor"
          strokeOpacity="0.85"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      )}
      {DAILY.map((p) => {
        const { x, y } = point(frac(times[p]));
        const started = now >= times[p];
        return (
          <g key={p}>
            {p === next && (
              <circle cx={x} cy={y} r="10" stroke="currentColor" strokeOpacity="0.5" />
            )}
            <circle
              cx={x}
              cy={y}
              r="5"
              fill={done[p] ? "currentColor" : "var(--hero)"}
              stroke="currentColor"
              strokeOpacity={started || done[p] ? 1 : 0.45}
              strokeWidth="1.5"
            />
          </g>
        );
      })}
      {sunUp && (
        <g>
          <circle cx={sun.x} cy={sun.y} r="14" fill="var(--sun)" fillOpacity="0.22" />
          <circle cx={sun.x} cy={sun.y} r="6.5" fill="var(--sun)" />
        </g>
      )}
    </svg>
  );
}
