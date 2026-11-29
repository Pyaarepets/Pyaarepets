/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Frappe site URL when the front-end is hosted separately; empty = same origin. */
  readonly VITE_FRAPPE_URL?: string;
}
