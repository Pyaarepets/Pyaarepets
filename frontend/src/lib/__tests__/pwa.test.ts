import { afterEach, describe, expect, it, vi } from "vitest";
import { registerServiceWorker } from "@/lib/pwa";

function stubServiceWorker() {
  const register = vi.fn().mockResolvedValue({});
  Object.defineProperty(navigator, "serviceWorker", { value: { register }, configurable: true });
  return register;
}

describe("registerServiceWorker", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    Reflect.deleteProperty(navigator, "serviceWorker");
  });

  it("registers /sw.js after load in the production build", () => {
    vi.stubEnv("PROD", true);
    const register = stubServiceWorker();
    registerServiceWorker();
    expect(register).not.toHaveBeenCalled();
    window.dispatchEvent(new Event("load"));
    expect(register).toHaveBeenCalledWith("/sw.js");
  });

  it("does nothing on the dev server", () => {
    vi.stubEnv("PROD", false);
    const register = stubServiceWorker();
    registerServiceWorker();
    window.dispatchEvent(new Event("load"));
    expect(register).not.toHaveBeenCalled();
  });

  it("does nothing in browsers without service workers", () => {
    vi.stubEnv("PROD", true);
    const addListener = vi.spyOn(window, "addEventListener");
    registerServiceWorker();
    expect(addListener).not.toHaveBeenCalledWith("load", expect.anything());
  });

  it("keeps the site working when registration fails", async () => {
    vi.stubEnv("PROD", true);
    const register = stubServiceWorker();
    register.mockRejectedValue(new Error("blocked"));
    registerServiceWorker();
    window.dispatchEvent(new Event("load"));
    await expect(register.mock.results[0].value).rejects.toThrow("blocked");
  });
});
