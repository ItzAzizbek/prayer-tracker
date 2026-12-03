import { pushKeys } from "@/lib/server/push";
import { upsertSub } from "@/lib/server/store";
import { parseSubscribe, readJson } from "@/lib/server/validate";

/** A phone asks for reminders, or tells us its place or settings changed. */
export async function POST(request: Request) {
  if (!pushKeys()) {
    return Response.json({ ok: false, why: "not set up" }, { status: 501 });
  }
  const input = parseSubscribe(await readJson(request));
  if (!input) {
    return Response.json({ ok: false, why: "bad request" }, { status: 400 });
  }
  const saved = await upsertSub(input, Date.now());
  if (!saved) {
    return Response.json({ ok: false, why: "full" }, { status: 503 });
  }
  return Response.json({ ok: true });
}
