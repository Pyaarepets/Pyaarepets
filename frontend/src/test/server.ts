import { setupServer } from "msw/node";

/** Fake Frappe server for tests (intercepts the SDK's real HTTP calls). */
export const server = setupServer();
