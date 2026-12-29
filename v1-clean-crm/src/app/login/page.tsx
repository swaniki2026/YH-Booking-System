"use client";

import Image from "next/image";
import { useActionState } from "react";
import { demoLogin, login, type AuthState } from "@/app/actions/auth";

const DEMO_USERS = [
  { mobile: "9767724244", label: "Sales Executive" },
  { mobile: "9767724248", label: "Sales Manager / GM" },
  { mobile: "9876543210", label: "Accounts" },
  { mobile: "9767724249", label: "Invoice Dept" },
  { mobile: "9767724251", label: "Store Keeper" },
  { mobile: "9767724252", label: "RTO" },
  { mobile: "9767724250", label: "Billing" },
  { mobile: "9767724245", label: "Admin" },
  { mobile: "9000000001", label: "CEO" },
  { mobile: "9000000002", label: "Owner" },
];

const initial: AuthState = {};

export default function LoginPage() {
  const [state, action, pending] = useActionState(login, initial);

  return (
    <main className="flex min-h-screen items-center justify-center bg-app px-4 py-10">
      <div className="w-full max-w-[400px] rounded-card border border-line bg-surface p-6">
        <div className="mb-4 flex justify-center">
          <Image src="/brand/honda-logo.svg" alt="Honda" width={72} height={58} priority />
        </div>
        <h1 className="text-[22px] font-bold tracking-tight text-heading">Yash Honda</h1>
        <p className="mb-6 mt-1 text-center text-xs text-muted">Booking &amp; Delivery · Staff sign in</p>

        <form action={action} className="space-y-3">
          <div className="field">
            <label htmlFor="mobile">Mobile number</label>
            <input id="mobile" name="mobile" inputMode="numeric" maxLength={10} defaultValue="9767724244" className="input" />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input id="password" name="password" type="password" className="input" />
          </div>
          {state.error ? <p className="text-center text-xs text-danger" role="alert">{state.error}</p> : null}
          <button type="submit" disabled={pending} className="btn primary block">
            {pending ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <div className="redbox mt-4">
          First password is your mobile number. You will be asked to set a new password after signing in.
        </div>

        <div className="mt-5 border-t border-line pt-4">
          <div className="eyebrow mb-2">Demo logins · click to sign in</div>
          <div className="grid grid-cols-2 gap-2">
            {DEMO_USERS.map((u) => (
              <form key={u.mobile} action={demoLogin.bind(null, u.mobile)}>
                <button type="submit" className="btn ghost sm w-full" title={`Login as ${u.mobile}`}>
                  {u.label}
                </button>
              </form>
            ))}
          </div>
          <p className="mt-2 text-center text-[10px] text-muted">Demo accounts only — remove before production.</p>
        </div>
      </div>
    </main>
  );
}
