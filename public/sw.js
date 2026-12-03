// A tiny helper that lets phones show prayer reminders.
// It does not save pages or change how the app loads.

// A reminder arrives from the server, even when the app is closed.
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    // Show a plain reminder if the message cannot be read.
  }
  const title = typeof data.title === "string" && data.title ? data.title : "Prayer time";
  const options = { icon: "/apple-icon" };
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
      return self.clients.openWindow("/");
    }),
  );
});
