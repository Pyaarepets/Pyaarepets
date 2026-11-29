import { render } from "@testing-library/react";
import { FrappeProvider } from "frappe-react-sdk";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router-dom";

/** Render inside the same providers the app uses: FrappeProvider (fresh SWR cache) + router. */
export function renderWithProviders(ui: ReactElement, { route = "/" }: { route?: string } = {}) {
  return render(
    <FrappeProvider url="" enableSocket={false} swrConfig={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
    </FrappeProvider>,
  );
}
