// A tiny helper that lets phones show prayer reminders.
// It does not save pages or change how the app loads.

// The app can live at the top of a site or in a sub-folder. The scope is the
// folder this file was loaded from, so every path below is built from it.
const HOME = self.registration.scope;
const ICON = new URL("icon-180.png", HOME).href;

// A reminder arrives from the server, even when the app is closed.
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    // Show a plain reminder if the message cannot be read.
  }
  const title = typeof data.title === "string" && data.title ? data.title : "Prayer time";
  const options = { icon: ICON };
  if (typeof data.body === "string") options.body = data.body;
  if (typeof data.tag === "string") options.tag = data.tag;
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

// When a reminder is tapped, bring the app to the front.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ("focus" in client) return client.focus();
      }
      return self.clients.openWindow(HOME);
    }),
  );
});
