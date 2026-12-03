import { pushKeys, tick } from "./push";

const STARTED = Symbol.for("five.push.timer");
type Globals = typeof globalThis & { [STARTED]?: boolean };

/**
 * Checks for due reminders every 30 seconds for as long as the server runs.
 * Set PUSH_TIMER=off on hosts that cannot keep a timer alive, and call
 * /api/push/tick from a cron job there instead.
 */
export function startPushTimer(): void {
  const g = globalThis as Globals;
  if (g[STARTED]) return;
  if (process.env.PUSH_TIMER === "off") return;
  if (!pushKeys()) {
    console.log("[push] keys are not set, so background reminders are off.");
    return;
  }
  g[STARTED] = true;

  const run = () => {
    tick().then(
      (r) => {
        if (r.sent > 0 || r.removed > 0) {
          console.log(`[push] sent ${r.sent}, removed ${r.removed}, failed ${r.failed}`);
        }
      },
      (e) => console.error(`[push] tick failed: ${String(e)}`),
    );
  };

  // unref lets the server shut down without waiting for the timer.
  setInterval(run, 30_000).unref();
  console.log("[push] background reminders are on. Checking every 30 seconds.");
}
