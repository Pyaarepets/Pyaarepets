import type { Metadata } from "next";
import { Suspense } from "react";
import { SignupClient } from "./SignupClient";

export const metadata: Metadata = { title: "Create account" };

export default function SignupPage() {
  return (
    <Suspense>
      <SignupClient />
    </Suspense>
  );
}
