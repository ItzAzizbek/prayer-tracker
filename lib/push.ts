"use client";

import { useEffect } from "react";
import { BASE } from "./base";
import { reminderSupport } from "./reminders";
import { getState, setState } from "./store";
import type { AppState } from "./types";

/**
 * Background reminders. The browser gives us an address for this phone, and we
 * hand it to our server with the phone's place. The server then sends a reminder
 * to that address when a prayer starts, even if the app is closed.
 */

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

/** True when the server has push keys and this browser can receive pushes. */
export function pushPossible(): boolean {
  return (
    PUBLIC_KEY !== "" &&
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window
  );
}

/** The server's public key as raw bytes, which is how browsers want it. */
function keyBytes(): Uint8Array<ArrayBuffer> {
  const padded = PUBLIC_KEY + "=".repeat((4 - (PUBLIC_KEY.length % 4)) % 4);
  const raw = window.atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function sameKey(sub: PushSubscription, bytes: Uint8Array): boolean {
  const current = sub.options.applicationServerKey;
  if (!current) return false;
  const a = new Uint8Array(current);
  return a.length === bytes.length && a.every((v, i) => v === bytes[i]);
}

/** The service worker, or null if it has not started after a few seconds. */
function worker(): Promise<ServiceWorkerRegistration | null> {
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<null>((resolve) => setTimeout(() => resolve(null), 8000)),
  ]);
}

function post(path: string, body: unknown): Promise<Response> {
  return fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    keepalive: true,
  });
}

type Config = Pick<AppState, "place" | "asr" | "method">;

/** Sign this phone up, or tell the server its place changed. True if it worked. */
export async function startPush(config: Config): Promise<boolean> {
  if (!pushPossible() || !config.place) return false;
  try {
    const reg = await worker();
    if (!reg) return false;
    const bytes = keyBytes();
    let sub = await reg.pushManager.getSubscription();
    // If the server's key changed, the old sign-up is useless. Start over.
    if (sub && !sameKey(sub, bytes)) {
      await sub.unsubscribe();
      sub = null;
    }
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: bytes,
      });
    }
    const res = await post("/api/push/subscribe", {
      subscription: sub.toJSON(),
      place: config.place,
      asr: config.asr,
      method: config.method,
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** Take this phone off the server's list and stop pushes to it. */
export async function stopPush(): Promise<void> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg || !("pushManager" in reg)) return;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return;
    await post("/api/push/unsubscribe", { endpoint: sub.endpoint }).catch(() => undefined);
    await sub.unsubscribe();
  } catch {
    // Nothing more we can do. The server drops dead addresses by itself.
  }
}

/** Ask the server to send one test reminder to this phone. */
export async function sendTestPush(): Promise<"sent" | "wait" | "failed"> {
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) return "failed";
    const res = await post("/api/push/test", { endpoint: sub.endpoint });
    if (res.status === 429) return "wait";
    return res.ok ? "sent" : "failed";
  } catch {
    return "failed";
  }
}

// What we last told the server since this page loaded. Stops us from
// sending the same sign-up again every time a screen opens.
let synced: string | null = null;

/** Keeps the server in step with the reminder switch, the place and the settings. */
export function usePushSync(s: AppState): void {
  const { reminders, place, asr, method } = s;
  useEffect(() => {
    if (!pushPossible()) {
      if (getState().pushOn) setState({ pushOn: false });
      return;
    }
    if (reminders && place && reminderSupport() === "ok") {
      const want = JSON.stringify({ place, asr, method });
      if (synced === want) return;
      synced = want;
      startPush({ place, asr, method }).then((ok) => {
        if (synced !== want) {
          // Something changed while we were signing up. If reminders were
          // switched off in the meantime, make sure the sign-up is undone.
          if (!getState().reminders) stopPush();
          return;
        }
        if (!ok) synced = null;
        if (getState().pushOn !== ok) setState({ pushOn: ok });
      });
    } else if (getState().pushOn || synced !== null) {
      synced = null;
      stopPush().then(() => {
        if (getState().pushOn) setState({ pushOn: false });
      });
    }
  }, [reminders, place, asr, method]);
}
