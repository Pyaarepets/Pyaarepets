import { Component, type ReactNode } from "react";
import { Logo } from "./Logo";
import { Button } from "./ui";

/** Catches a page that crashed or whose code failed to download (e.g. after an update), instead of a blank screen. */
export class ErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="mx-auto max-w-md px-4 py-10 sm:px-6">
        <Logo />
        <h1 className="mt-10 text-2xl font-bold tracking-tight">
          This page couldn't load
        </h1>
        <p className="mt-2 text-ink-muted">
          Please reload the page. If it keeps happening, contact support.
        </p>
        <Button className="mt-6" onClick={() => window.location.reload()}>
          Reload page
        </Button>
      </main>
    );
  }
}
