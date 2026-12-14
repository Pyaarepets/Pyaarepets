type Listener = (data: unknown) => void;

/** A stand-in for Frappe's socket: tests call `push(event, data)` as if the server published it. */
export function fakeSocket() {
  const listeners = new Map<string, Set<Listener>>();
  const socket = {
    on: (event: string, fn: Listener) => void (listeners.get(event) ?? listeners.set(event, new Set()).get(event)!).add(fn),
    off: (event: string, fn: Listener) => void listeners.get(event)?.delete(fn),
  };
  return {
    socket,
    push: (event: string, data: unknown) => listeners.get(event)?.forEach((fn) => fn(data)),
    count: (event: string) => listeners.get(event)?.size ?? 0,
  };
}
