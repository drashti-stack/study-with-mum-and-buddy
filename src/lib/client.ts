export class ApiClientError extends Error {
  status: number;
  fields?: Record<string, string>;

  constructor(message: string, status: number, fields?: Record<string, string>) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const response = await fetch(path, { ...init, headers });
  const data = (await response.json().catch(() => ({}))) as {
    error?: string;
    fields?: Record<string, string>;
  };
  if (!response.ok) {
    throw new ApiClientError(data.error || "Request failed", response.status, data.fields);
  }
  return data as T;
}

/** Fired after notifications are read, so the bell and the notifications page stay in step without a refresh. */
export const NOTIFICATIONS_CHANGED = "notifications:changed";

export function announceNotificationsChanged(source?: string) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(NOTIFICATIONS_CHANGED, { detail: source }));
}

/**
 * Signs out and stops phone notifications on this browser, so the next person
 * to use it (or nobody) does not keep getting reminders meant for this account.
 */
export async function logOut() {
  let endpoint: string | undefined;
  try {
    if ("serviceWorker" in navigator) {
      const registration = await navigator.serviceWorker.getRegistration("/");
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        endpoint = subscription.endpoint;
        await subscription.unsubscribe().catch(() => undefined);
      }
    }
  } catch {
    // Notifications are optional: never let them block signing out.
  }
  await api("/api/auth/logout", { method: "POST", body: JSON.stringify(endpoint ? { endpoint } : {}) });
}
