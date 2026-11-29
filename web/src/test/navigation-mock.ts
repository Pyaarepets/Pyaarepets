// Shared mock state for next/navigation. Use with:
//   vi.mock("next/navigation", () => navigationModule());
import { vi } from "vitest";

export const nav = {
  replace: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
  params: new URLSearchParams(),
};

export function navigationModule() {
  return {
    useRouter: () => ({ replace: nav.replace, push: nav.push, refresh: nav.refresh }),
    useSearchParams: () => nav.params,
  };
}

export function resetNav(search = "") {
  nav.replace.mockReset();
  nav.push.mockReset();
  nav.refresh.mockReset();
  nav.params = new URLSearchParams(search);
}
