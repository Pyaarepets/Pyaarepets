/** Registers the service worker (served by Frappe at /sw.js) so the app can be installed and opens offline. */
export function registerServiceWorker() {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  window.addEventListener(
    "load",
    () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Install support is optional: the site works the same without it.
      });
    },
    { once: true },
  );
}
