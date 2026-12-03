/** Runs once when the server starts. It switches on the reminder timer. */
export async function register() {
  // The timer needs Node.js, and must not start while the app is only being built.
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  const { startPushTimer } = await import("./lib/server/timer");
  startPushTimer();
}
