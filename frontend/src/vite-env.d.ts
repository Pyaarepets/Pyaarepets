/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Frappe site URL when the front-end is hosted separately; empty = same origin. */
  readonly VITE_FRAPPE_URL?: string;
  /** Frappe site name for realtime, only for the Vite dev server (the served page sets window.site_name). */
  readonly VITE_SITE_NAME?: string;
  /** Frappe socket.io port when the page runs on another port (e.g. the Vite dev server: 9000). */
  readonly VITE_SOCKET_PORT?: string;
}

interface Window {
  /** Set by the Frappe-served page (www/frontend.html). */
  site_name?: string;
  /** The site's public VAPID key for Web Push (set by the served page). */
  push_key?: string;
}
