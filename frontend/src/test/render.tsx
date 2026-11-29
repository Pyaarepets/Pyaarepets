import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router-dom";
import { FrappeWrapper } from "./hooks";

/** Render inside the same providers the app uses: FrappeProvider (fresh SWR cache) + router. */
export function renderWithProviders(ui: ReactElement, { route = "/" }: { route?: string } = {}) {
  return render(
    <FrappeWrapper>
      <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
    </FrappeWrapper>,
  );
}
