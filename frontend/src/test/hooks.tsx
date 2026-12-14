import { FrappeContext, FrappeProvider } from "frappe-react-sdk";
import { useContext, type ReactNode } from "react";

/** Wrapper for renderHook: FrappeProvider with a fresh SWR cache. */
export const FrappeWrapper = ({ children }: { children: ReactNode }) => (
  <FrappeProvider url="" enableSocket={false} swrConfig={{ provider: () => new Map(), dedupingInterval: 0 }}>
    {children}
  </FrappeProvider>
);

/** Gives the children `socket` in place of FrappeProvider's (render inside FrappeWrapper). */
export function WithSocket({ socket, children }: { socket: unknown; children: ReactNode }) {
  const ctx = useContext(FrappeContext);
  return <FrappeContext.Provider value={{ ...ctx!, socket: socket as never }}>{children}</FrappeContext.Provider>;
}
