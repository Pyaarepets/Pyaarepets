import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, vi } from "vitest";
import { server } from "./server";

// Full page loads are asserted through this mock (jsdom cannot navigate).
vi.mock("@/lib/navigation", () => ({ hardNavigate: vi.fn() }));
// jsdom has no layout, so no scrolling.
Element.prototype.scrollIntoView = () => undefined;

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
  sessionStorage.clear();
  document.cookie = "user_id=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
  vi.clearAllMocks();
});
afterAll(() => server.close());
