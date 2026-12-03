import { removeSubs } from "@/lib/server/store";
import { isPushEndpoint, readJson } from "@/lib/server/validate";

/** A phone turns reminders off. We forget it and its place. */
export async function POST(request: Request) {
  const body = (await readJson(request)) as { endpoint?: unknown } | null;
  if (!body || !isPushEndpoint(body.endpoint)) {
    return Response.json({ ok: false, why: "bad request" }, { status: 400 });
  }
  await removeSubs([body.endpoint]);
  return Response.json({ ok: true });
}
