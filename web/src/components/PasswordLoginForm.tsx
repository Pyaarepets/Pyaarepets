"use client";

import { useState, type FormEvent } from "react";
import { loginWithPassword } from "@/lib/api";
import { FrappeError } from "@/lib/frappe";
import { isValidEmail } from "@/lib/validation";
import { Button, TextField } from "./ui";

/** Email + password login using Frappe's built-in /api/method/login. */
export function PasswordLoginForm({ onSuccess }: { onSuccess: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!isValidEmail(email) || !password) {
      setError("Enter your email and password.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await loginWithPassword(email.trim().toLowerCase(), password);
      onSuccess();
    } catch (err) {
      setError(
        err instanceof FrappeError && err.status === 401
          ? "Incorrect email or password."
          : err instanceof FrappeError
            ? err.message
            : "Could not log in.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@example.com"
      />
      <TextField
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={error}
        hint="Signed up with mobile? Add an email and password from your profile first."
      />
      <Button type="submit" full loading={busy}>
        Log in
      </Button>
    </form>
  );
}
