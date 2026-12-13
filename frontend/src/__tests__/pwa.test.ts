import { beforeEach, describe, expect, it, vi } from "vitest";
import SW from "../../../pyaarepets/www/sw.js?raw";
import INDEX_HTML from "../../index.html?raw";
import FAVICON from "../../public/favicon.svg?raw";
import manifest from "../../public/manifest.json";

// PNG files as data URLs, keyed by their path under public/.
const PNGS = Object.fromEntries(
  Object.entries(import.meta.glob<string>("../../public/icons/*.png", { query: "?inline", import: "default", eager: true })).map(
    ([path, url]) => [path.replace("../../public/", ""), url],
  ),
);
const ORIGIN = "https://pyaarepets.com";
const ASSET = `${ORIGIN}/assets/pyaarepets/frontend/assets/index-abc123.js`;

/** Runs sw.js against a fake worker scope and Cache Storage. */
function loadWorker(network: (url: string) => Promise<Response>) {
  const listeners: Record<string, (event: unknown) => void> = {};
  const store = new Map<string, Response>();
  const cache = {
    match: async (req: Request) => store.get(req.url)?.clone(),
    put: async (req: Request, res: Response) => void store.set(req.url, res),
    keys: async () => [...store.keys()].map((url) => new Request(url)),
    delete: async (req: Request) => store.delete(req.url),
  };
  const self = {
    location: new URL(ORIGIN),
    addEventListener: (type: string, fn: (event: unknown) => void) => (listeners[type] = fn),
    skipWaiting: vi.fn(),
    clients: { claim: vi.fn() },
  };
  const fetch = vi.fn((req: Request) => network(req.url));
  new Function("self", "caches", "fetch", SW)(self, { open: async () => cache }, fetch);

  async function request(url: string, init: RequestInit & { navigate?: boolean } = {}) {
    const req = new Request(url, init);
    if (init.navigate) Object.defineProperty(req, "mode", { value: "navigate" });
    let responded: Promise<Response> | undefined;
    listeners.fetch({ request: req, respondWith: (r: Promise<Response>) => (responded = r) });
    return responded && (await responded);
  }
  return { request, fetch, store, self, listeners };
}

const online = async (url: string) => new Response(`body of ${url}`);
const offline = async () => Promise.reject(new TypeError("Failed to fetch"));

describe("service worker (pyaarepets/www/sw.js)", () => {
  beforeEach(() => vi.clearAllMocks());

  it("shows the offline page when a page can't load", async () => {
    const res = await loadWorker(offline).request(`${ORIGIN}/home`, { navigate: true });
    expect(res?.headers.get("Content-Type")).toContain("text/html");
    const html = await res!.text();
    expect(html).toContain("<h1>You're offline</h1>");
    expect(html).toContain("Check your connection and try again.");
    expect(html).toContain(">Try again</button>");
  });

  it("loads pages from the server when online and never caches them", async () => {
    const sw = loadWorker(online);
    const res = await sw.request(`${ORIGIN}/pets`, { navigate: true });
    expect(await res!.text()).toBe(`body of ${ORIGIN}/pets`);
    expect(sw.store.size).toBe(0);
  });

  it("keeps the app's built files and serves them from the phone next time", async () => {
    const sw = loadWorker(online);
    expect(await (await sw.request(ASSET))!.text()).toBe(`body of ${ASSET}`);
    expect(await (await sw.request(ASSET))!.text()).toBe(`body of ${ASSET}`);
    expect(sw.fetch).toHaveBeenCalledTimes(1);
  });

  it("does not keep failed file downloads", async () => {
    const sw = loadWorker(async () => new Response("", { status: 404 }));
    expect((await sw.request(ASSET))!.status).toBe(404);
    expect(sw.store.size).toBe(0);
  });

  it("keeps at most 60 files and drops the oldest first", async () => {
    const sw = loadWorker(online);
    for (let i = 0; i < 61; i++) await sw.request(ASSET.replace("abc123", `v${i}`));
    expect(sw.store.size).toBe(60);
    expect(sw.store.has(ASSET.replace("abc123", "v0"))).toBe(false);
    expect(sw.store.has(ASSET.replace("abc123", "v60"))).toBe(true);
  });

  it.each([
    ["API reads", `${ORIGIN}/api/resource/Pet`, {}],
    ["API actions", `${ORIGIN}/api/method/logout`, { method: "POST" }],
    ["uploaded files", `${ORIGIN}/files/milo.jpg`, {}],
    ["the manifest (not hashed)", `${ORIGIN}/assets/pyaarepets/frontend/manifest.json`, {}],
    ["other sites", "https://fonts.gstatic.com/font.woff2", {}],
  ])("leaves %s to the browser", async (_name, url, init) => {
    const sw = loadWorker(online);
    expect(await sw.request(url, init)).toBeUndefined();
    expect(sw.fetch).not.toHaveBeenCalled();
  });

  it("takes over open tabs as soon as it is installed", () => {
    const sw = loadWorker(online);
    sw.listeners.install({});
    expect(sw.self.skipWaiting).toHaveBeenCalled();
    sw.listeners.activate({ waitUntil: () => undefined });
    expect(sw.self.clients.claim).toHaveBeenCalled();
  });

  it("is plain JavaScript that Frappe's Jinja rendering leaves unchanged", () => {
    for (const token of ["{{", "{%", "{#", ".__", "{index}", "{next}"]) expect(SW).not.toContain(token);
  });
});

/** Width and height from a PNG file's header. */
function pngSize(path: string) {
  const png = new DataView(Uint8Array.from(atob(PNGS[path].split(",")[1]), (c) => c.charCodeAt(0)).buffer);
  return `${png.getUint32(16)}x${png.getUint32(20)}`;
}

describe("installable app", () => {
  it("describes PyaarePets, opening Home full screen", () => {
    expect(manifest).toMatchObject({
      name: "PyaarePets",
      short_name: "PyaarePets",
      start_url: "/home",
      scope: "/",
      display: "standalone",
      theme_color: "#0F766E",
    });
  });

  it("has every icon phones need, at its stated size", () => {
    const purposes = manifest.icons.map((icon) => icon.purpose);
    expect(purposes).toEqual(expect.arrayContaining(["any", "maskable"]));
    for (const icon of manifest.icons) expect(pngSize(icon.src)).toBe(icon.sizes);
    expect(manifest.icons.some((icon) => icon.sizes === "192x192")).toBe(true);
    expect(manifest.icons.some((icon) => icon.sizes === "512x512")).toBe(true);
  });

  it("is linked from the page, with the iPhone home-screen icon", () => {
    const html = INDEX_HTML;
    expect(html).toContain('<link rel="manifest" href="/manifest.json" />');
    expect(html).toContain('<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />');
    expect(html).toContain('<meta name="theme-color" content="#0F766E" />');
    expect(pngSize("icons/apple-touch-icon.png")).toBe("180x180");
  });

  it("uses the brand teal for the browser-tab icon too", () => {
    expect(FAVICON).toContain('fill="#0F766E"');
    expect(FAVICON).not.toContain("#f05d23");
  });
});
