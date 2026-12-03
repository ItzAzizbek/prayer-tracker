import type { Asr, Method } from "../aladhan";
import type { Place } from "../types";

/**
 * Checks for anything a browser sends to the reminder routes.
 * Nothing from outside is trusted until it has passed through here.
 */

/**
 * The only places we will ever send a reminder to. These are the push services
 * run by the browser makers. Without this list, anyone could make our server
 * call any web address they like.
 */
const PUSH_HOSTS = [
  "fcm.googleapis.com", // Chrome, Edge, Brave, Opera, Samsung Internet
  "updates.push.services.mozilla.com", // Firefox
  "web.push.apple.com", // Safari on iPhone, iPad and Mac
  "notify.windows.com", // Edge on Windows
];

export function isPushEndpoint(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2000) return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.username || url.password) return false;
  if (url.port !== "" && url.port !== "443") return false;
  const host = url.hostname.toLowerCase();
  return PUSH_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
}

const B64URL = /^[A-Za-z0-9_-]+={0,2}$/;

function isKey(value: unknown, max: number): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= max && B64URL.test(value);
}

function cleanText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  // Letters, spaces and the few marks that turn up in place names.
  if (text.length === 0 || text.length > 80) return null;
  if (!/^[\p{L}\p{M}\p{N} .,'’()\-/]+$/u.test(text)) return null;
  return text;
}

function parsePlace(value: unknown): Place | null {
  if (!value || typeof value !== "object") return null;
  const p = value as Record<string, unknown>;
  if (p.kind === "coords") {
    const { lat, lon } = p;
    if (typeof lat !== "number" || typeof lon !== "number") return null;
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
    // Two decimals is about one kilometre. We never keep more than that.
    return {
      kind: "coords",
      lat: Math.round(lat * 100) / 100,
      lon: Math.round(lon * 100) / 100,
    };
  }
  if (p.kind === "city") {
    const city = cleanText(p.city);
    const country = cleanText(p.country);
    if (!city || !country) return null;
    return { kind: "city", city, country };
  }
  return null;
}

function parseMethod(value: unknown): Method | null {
  if (value === "auto") return "auto";
  if (typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 23) {
    return value;
  }
  return null;
}

export type SubscribeInput = {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  place: Place;
  asr: Asr;
  method: Method;
};

/** Returns the cleaned request, or null if anything about it looks wrong. */
export function parseSubscribe(body: unknown): SubscribeInput | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const sub = b.subscription as Record<string, unknown> | undefined;
  if (!sub || typeof sub !== "object") return null;
  if (!isPushEndpoint(sub.endpoint)) return null;
  const keys = sub.keys as Record<string, unknown> | undefined;
  if (!keys || typeof keys !== "object") return null;
  if (!isKey(keys.p256dh, 200) || !isKey(keys.auth, 100)) return null;
  const place = parsePlace(b.place);
  if (!place) return null;
  if (b.asr !== "standard" && b.asr !== "hanafi") return null;
  const method = parseMethod(b.method);
  if (method === null) return null;
  return {
    endpoint: sub.endpoint,
    keys: { p256dh: keys.p256dh, auth: keys.auth },
    place,
    asr: b.asr,
    method,
  };
}

/** Read a small JSON body. Returns null if it is too big or not JSON. */
export async function readJson(request: Request, maxBytes = 4000): Promise<unknown> {
  let text: string;
  try {
    text = await request.text();
  } catch {
    return null;
  }
  if (text.length === 0 || text.length > maxBytes) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
