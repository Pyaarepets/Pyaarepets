import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router-dom";
import { FrappeWrapper } from "./hooks";

/**
 * Render inside the same providers the app uses: FrappeProvider (fresh SWR cache) + router.
 * `from` = pages opened earlier in the app (browser history before `route`).
 */
export function renderWithProviders(ui: ReactElement, { route = "/", from = [] }: { route?: string; from?: string[] } = {}) {
  return render(
    <FrappeWrapper>
      <MemoryRouter initialEntries={[...from, route]} initialIndex={from.length}>
        {ui}
      </MemoryRouter>
    </FrappeWrapper>,
  );
}
