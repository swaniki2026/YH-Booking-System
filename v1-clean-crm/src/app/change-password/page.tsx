"use client";

import { useActionState } from "react";
import { changePassword, type AuthState } from "@/app/actions/auth";

const initial: AuthState = {};

export default function ChangePasswordPage() {
  const [state, action, pending] = useActionState(changePassword, initial);
  return (
    <main className="flex min-h-screen items-center justify-center bg-app px-4 py-10">
      <form action={action} className="w-full max-w-[400px] rounded-card border border-line bg-surface p-6">
        <h1 className="text-xl font-bold text-heading">Set a new password</h1>
        <p className="mb-6 mt-1 text-center text-xs text-muted">Required on first login</p>
        <div className="space-y-3">
          <div className="field">
            <label htmlFor="password">New password</label>
            <input id="password" name="password" type="password" className="input" />
          </div>
          <div className="field">
            <label htmlFor="confirm">Confirm password</label>
            <input id="confirm" name="confirm" type="password" className="input" />
          </div>
          {state.error ? <p className="text-center text-xs text-danger" role="alert">{state.error}</p> : null}
          <button type="submit" disabled={pending} className="btn primary block">Save password</button>
        </div>
      </form>
    </main>
  );
}
