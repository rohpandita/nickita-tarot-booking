"use client";

import { useActionState } from "react";
import { signIn } from "../actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(signIn, null);
  return (
    <form action={action} className="mt-6 space-y-3">
      <label className="block text-sm">
        <span className="text-stone-700">Email</span>
        <input name="email" type="email" required autoComplete="email"
          className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 outline-none focus:border-stone-900" />
      </label>
      <label className="block text-sm">
        <span className="text-stone-700">Password</span>
        <input name="password" type="password" required autoComplete="current-password"
          className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 outline-none focus:border-stone-900" />
      </label>
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      <button disabled={pending}
        className="w-full rounded-lg bg-stone-900 px-4 py-2.5 font-medium text-white hover:bg-stone-700 disabled:bg-stone-400">
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
