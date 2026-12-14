// PyaarePets service worker, served by Frappe at /sw.js so its scope is the whole site.
// Keeps the React app's built files on the phone and shows an offline page when a page can't load.
// Pages and API calls always go to the server, so data and sign-in are never served from a cache.
// Shows chat alerts sent with Web Push while the app is in the background or closed.

const CACHE = "pyaarepets-assets";
const ASSETS = "/assets/pyaarepets/frontend/assets/"; // Vite's hashed files: never change once built
const MAX_FILES = 60; // older builds' files are dropped first
const ICON = "/assets/pyaarepets/frontend/icons/icon-192.png";

const OFFLINE_PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#0F766E">
<title>You're offline - PyaarePets</title>
<style>
:root { --page: #FAF8F5; --card: #FFFFFF; --ink: #16233A; --muted: #4E5A6B; --brand: #0F766E; --on-brand: #FFFFFF; }
@media (prefers-color-scheme: dark) {
  :root { --page: #161412; --card: #1E1B18; --ink: #EEF1F5; --muted: #B4BCC8; --brand: #2DD4BF; --on-brand: #06201D; }
}
body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: var(--page); color: var(--ink);
  font-family: Figtree, system-ui, -apple-system, "Segoe UI", sans-serif; }
main { max-width: 22rem; margin: 1rem; padding: 2rem 1.5rem; text-align: center; background: var(--card); border-radius: 12px;
  box-shadow: 0 1px 2px rgb(22 35 58 / 0.06), 0 2px 6px rgb(22 35 58 / 0.06); }
h1 { margin: 0 0 0.5rem; font-size: 1.25rem; }
p { margin: 0 0 1.5rem; color: var(--muted); font-size: 0.875rem; }
button { border: 0; border-radius: 12px; padding: 0.625rem 1rem; background: var(--brand); color: var(--on-brand);
  font: inherit; font-size: 0.875rem; font-weight: 600; cursor: pointer; }
</style>
</head>
<body>
<main>
<h1>You're offline</h1>
<p>Check your connection and try again.</p>
<button type="button" onclick="location.reload()">Try again</button>
</main>
</body>
</html>`;

function offlinePage() {
	return new Response(OFFLINE_PAGE, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}

async function cacheFirst(request) {
	const cache = await caches.open(CACHE);
	const cached = await cache.match(request);
	if (cached) return cached;
	const response = await fetch(request);
	if (response.ok) {
		await cache.put(request, response.clone());
		const keys = await cache.keys();
		await Promise.all(
			keys.slice(0, Math.max(0, keys.length - MAX_FILES)).map((key) => cache.delete(key))
		);
	}
	return response;
}

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
	const request = event.request;
	if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
	if (request.mode === "navigate") {
		event.respondWith(fetch(request).catch(offlinePage));
	} else if (new URL(request.url).pathname.startsWith(ASSETS)) {
		event.respondWith(cacheFirst(request));
	}
});

async function windows() {
	return self.clients.matchAll({ type: "window", includeUncontrolled: true });
}

self.addEventListener("push", (event) => {
	const alert = event.data ? event.data.json() : {};
	event.waitUntil(
		(async () => {
			// The open app shows its own banner.
			if ((await windows()).some((w) => w.visibilityState === "visible")) return;
			await self.registration.showNotification(alert.title || "PyaarePets", {
				body: alert.body,
				tag: alert.tag, // one alert per chat, replaced by the newest
				renotify: true,
				icon: ICON,
				badge: ICON,
				data: { url: alert.url || "/" },
			});
		})()
	);
});

self.addEventListener("notificationclick", (event) => {
	event.notification.close();
	const url = new URL(event.notification.data?.url || "/", self.location.origin).href;
	event.waitUntil(
		(async () => {
			const open = (await windows()).find(
				(w) => new URL(w.url).origin === self.location.origin
			);
			if (!open) return self.clients.openWindow(url);
			await open.focus();
			return open.navigate(url);
		})()
	);
});
