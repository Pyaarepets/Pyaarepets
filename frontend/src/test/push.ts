import { onTestFinished, vi } from "vitest";

/** 87 base64url characters: a 65-byte public key, the size of a real VAPID key. */
export const PUSH_KEY = `B${"A".repeat(86)}`;
export const SUBSCRIPTION = { endpoint: "https://push.example/device-1", p256dh: "BKey", auth: "secret" };

/** A browser with a service worker and the Push API; `permission` is the notification permission. */
export function fakePushBrowser({ permission = "granted", subscribed = false } = {}) {
  const unsubscribe = vi.fn().mockResolvedValue(true);
  const subscription = {
    toJSON: () => ({ endpoint: SUBSCRIPTION.endpoint, keys: { p256dh: SUBSCRIPTION.p256dh, auth: SUBSCRIPTION.auth } }),
    unsubscribe,
  };
  let current = subscribed ? subscription : null;
  const subscribe = vi.fn(async () => (current = subscription));
  const pushManager = { getSubscription: vi.fn(async () => current), subscribe };
  const requestPermission = vi.fn(async () => (notification.permission = "granted"));
  const notification = Object.assign(vi.fn(), { permission, requestPermission });
  vi.stubGlobal("Notification", notification);
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: { getRegistration: vi.fn(async () => ({ pushManager })) },
  });
  window.push_key = PUSH_KEY;
  sessionStorage.clear();
  onTestFinished(() => {
    Reflect.deleteProperty(navigator, "serviceWorker");
    delete window.push_key;
    sessionStorage.clear();
  });
  return { subscribe, unsubscribe, requestPermission };
}
