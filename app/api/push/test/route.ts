import { pushKeys, sendTo } from "@/lib/server/push";
import { getSub, removeSubs } from "@/lib/server/store";
import { isPushEndpoint, readJson } from "@/lib/server/validate";

// One test every 15 seconds per phone is plenty.
const LAST = Symbol.for("five.push.lastTest");
type Globals = typeof globalThis & { [LAST]?: Map<string, number> };

/** Send a test reminder to a phone that is already on the list. */
export async function POST(request: Request) {
  const keys = pushKeys();
  if (!keys) {
    return Response.json({ ok: false, why: "not set up" }, { status: 501 });
  }
  const body = (await readJson(request)) as { endpoint?: unknown } | null;
  if (!body || !isPushEndpoint(body.endpoint)) {
    return Response.json({ ok: false, why: "bad request" }, { status: 400 });
  }
  // Only phones that signed up can be sent a test. Nobody can use this to ping strangers.
  const sub = await getSub(body.endpoint);
  if (!sub) {
    return Response.json({ ok: false, why: "not found" }, { status: 404 });
  }

  const g = globalThis as Globals;
  const last = (g[LAST] ??= new Map());
  const now = Date.now();
  if (now - (last.get(sub.endpoint) ?? 0) < 15_000) {
    return Response.json({ ok: false, why: "too soon" }, { status: 429 });
  }
  if (last.size >= 1000) last.clear();
  last.set(sub.endpoint, now);

  const outcome = await sendTo(
    sub,
    {
      title: "Reminders are working",
      body: "You will get one like this when each prayer starts.",
      tag: "five:test",
    },
    keys,
  );
  if (outcome === "gone") await removeSubs([sub.endpoint]);
  return Response.json({ ok: outcome === "sent" }, { status: outcome === "sent" ? 200 : 502 });
}
