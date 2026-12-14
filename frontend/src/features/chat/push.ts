// Web Push in this browser: the browser's own push service and the site's public VAPID key, no Firebase.
// The service worker (/sw.js) shows the alert when the app is closed or in the background.

const SAVED = "pyaarepets-push-saved";

type Subscription = { endpoint: string; p256dh: string; auth: string };

function keyBytes(base64url: string) {
  const base64 = base64url.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

/** This browser's push subscription (created if needed), or null where push isn't available. */
export async function browserSubscription(): Promise<Subscription | null> {
  const key = window.push_key?.startsWith("{{") ? undefined : window.push_key;
  const registration = key && "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
  if (!key || !registration?.pushManager) return null;
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) }));
  const { endpoint, keys } = subscription.toJSON();
  return endpoint && keys?.p256dh && keys.auth ? { endpoint, p256dh: keys.p256dh, auth: keys.auth } : null;
}

/** The subscription was already sent to the server in this tab session. */
export const alreadySaved = (endpoint: string) => sessionStorage.getItem(SAVED) === endpoint;
export const markSaved = (endpoint: string) => sessionStorage.setItem(SAVED, endpoint);

/** Stop alerts on this browser (on log out); the server drops the row when the push service reports it gone. */
export async function dropBrowserSubscription() {
  sessionStorage.removeItem(SAVED);
  const registration = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
  await (await registration?.pushManager?.getSubscription())?.unsubscribe();
}

/** The browser allows notifications from this site. */
export const notificationsAllowed = () => "Notification" in window && Notification.permission === "granted";
