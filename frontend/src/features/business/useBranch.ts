import { useSyncExternalStore } from "react";
import { useAccount } from "@/features/profile/api";

const KEY = "pyaarepets.branch";
const listeners = new Set<() => void>();

function read() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function chooseBranch(name: string) {
  try {
    localStorage.setItem(KEY, name);
  } catch {
    // Storage blocked: the main business stays selected.
  }
  listeners.forEach((l) => l());
}

/** The branch the owner is working in: the last one chosen, else the main business. */
export function useBranch() {
  const { data: account } = useAccount();
  const saved = useSyncExternalStore((l) => (listeners.add(l), () => void listeners.delete(l)), read);
  const branches = account?.businesses ?? [];
  const current = branches.find((b) => b.name === saved);
  return { account, branches, current: current ?? branches[0], id: current?.name ?? account?.business };
}

export type Scope = "one" | "all";
// One choice shared by the dashboard, Inbox and reports, so their numbers agree.
let scope: Scope = "one";

export function chooseScope(next: Scope) {
  scope = next;
  listeners.forEach((l) => l());
}

export const useScopeChoice = () =>
  useSyncExternalStore((l) => (listeners.add(l), () => void listeners.delete(l)), () => scope);
