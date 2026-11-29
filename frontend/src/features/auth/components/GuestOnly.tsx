import { useEffect, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { useFrappeAuth } from "frappe-react-sdk";
import { hardNavigate } from "@/lib/navigation";
import { safeRedirect } from "@/lib/validation";

/**
 * Wraps /sign-in and /signup: someone who is already logged in (Frappe session) is sent on to
 * `next` (default /my-profile) instead of seeing the form again.
 */
export function GuestOnly({ children }: { children: ReactNode }) {
  const [params] = useSearchParams();
  const { currentUser, isLoading } = useFrappeAuth();
  const next = safeRedirect(params.get("next"));

  useEffect(() => {
    if (currentUser) hardNavigate(next);
  }, [currentUser, next]);

  if (isLoading || currentUser) return null;
  return children;
}
