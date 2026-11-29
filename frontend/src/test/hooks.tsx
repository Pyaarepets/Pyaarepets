import { FrappeProvider } from "frappe-react-sdk";
import type { ReactNode } from "react";

/** Wrapper for renderHook: FrappeProvider with a fresh SWR cache. */
export const FrappeWrapper = ({ children }: { children: ReactNode }) => (
  <FrappeProvider url="" enableSocket={false} swrConfig={{ provider: () => new Map(), dedupingInterval: 0 }}>
    {children}
  </FrappeProvider>
);
