import { timingSafeEqual } from "node:crypto";
import { tick } from "@/lib/server/push";

/**
 * For hosts that cannot keep a timer running. Point a cron job at this address
 * once a minute, with the header "Authorization: Bearer <CRON_SECRET>".
 * It is switched off unless CRON_SECRET is set.
 */
async function handle(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return new Response("Not found", { status: 404 });

  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const wanted = Buffer.from(`Bearer ${secret}`);
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) {
    return new Response("Not allowed", { status: 401 });
  }
  return Response.json(await tick());
}

export const GET = handle;
export const POST = handle;
