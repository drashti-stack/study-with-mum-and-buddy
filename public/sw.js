/* Service worker: shows phone notifications sent by the server. */
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  event.waitUntil(
    signedOut().then((out) => {
      if (out) {
        // Nobody is signed in on this browser: stop reminders here for good.
        // The server forgets this device the next time a send to it fails.
        return self.registration.pushManager.getSubscription().then((sub) => sub && sub.unsubscribe());
      }
      return self.registration.showNotification(data.title || "Study with Mum and Buddy", {
        body: data.body || "",
        icon: "/icons/icon-192.png",
        badge: "/icons/icon-192.png",
        data: { url: data.url || "/" },
      });
    }),
  );
});

/** True only when the server says nobody is signed in. Offline or a server error still shows the reminder. */
function signedOut() {
  return fetch("/api/auth/me", { credentials: "same-origin", cache: "no-store" })
    .then((response) => response.status === 401)
    .catch(() => false);
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      for (const client of windows) {
        if ("focus" in client) {
          if ("navigate" in client) client.navigate(url).catch(() => undefined);
          return client.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
