"use client";

import Link from "next/link";
import { Component, type ErrorInfo, type ReactNode } from "react";

type Props = { children: ReactNode };
type State = { error: Error | null };

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    void fetch("/api/monitor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        level: "error",
        message: error.message || "Unhandled UI error",
        path: window.location.pathname,
        stack: (error.stack || info.componentStack || "").slice(0, 3000),
      }),
      keepalive: true,
    }).catch(() => undefined);
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFF7F7] p-6 text-[#374151]">
        <div className="w-full max-w-[420px] rounded-2xl border border-[#F3C9C9] bg-white p-8 text-center shadow-sm">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#FDECEC] text-xl font-bold text-[#C62828]">!</div>
          <h1 className="mb-2 mt-4 text-xl font-bold text-[#111827]">Something went wrong</h1>
          <p className="m-0 text-sm leading-relaxed text-[#6B7280]">
            We hit an unexpected error while loading this page. Your saved work is safe — reload the page or head back home.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => window.location.reload()}
              className="rounded-lg bg-[#C62828] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#A30000]">
              Reload
            </button>
            <Link href="/home"
              className="rounded-lg border border-[#E4E6EA] bg-white px-5 py-2.5 text-sm font-semibold text-[#374151] transition-colors hover:bg-[#F4F5F7]">
              Go to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }
}
