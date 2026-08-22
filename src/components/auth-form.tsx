"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import Link from "next/link";

type Mode = "login" | "register";

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);

    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(form.entries());

    const response = await fetch(`/api/auth/${mode}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await response.json();
    setPending(false);

    if (!response.ok) {
      setError(data.issues?.[0]?.message ?? data.error ?? "Something went wrong");
      return;
    }

    const next = searchParams.get("next");
    const fallback = data.role === "PASSENGER" ? "/search" : "/admin";
    router.replace(next && next.startsWith("/") ? next : fallback);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="card mx-auto w-full max-w-md p-6">
      <h1 className="text-2xl font-bold text-slate-900">
        {mode === "login" ? "Welcome back" : "Create your ECO Bus account"}
      </h1>
      <p className="mt-1 text-sm text-slate-500">
        {mode === "login"
          ? "Sign in to manage bookings and tickets."
          : "Book seats, get e-tickets and follow your bus live."}
      </p>

      <div className="mt-6 space-y-4">
        {mode === "register" && (
          <div>
            <label className="label" htmlFor="name">
              Full name
            </label>
            <input id="name" name="name" className="field" required minLength={2} autoComplete="name" />
          </div>
        )}

        <div>
          <label className="label" htmlFor="email">
            Email
          </label>
          <input id="email" name="email" type="email" className="field" required autoComplete="email" />
        </div>

        {mode === "register" && (
          <div>
            <label className="label" htmlFor="phone">
              Phone (optional)
            </label>
            <input id="phone" name="phone" className="field" autoComplete="tel" placeholder="+254712345678" />
          </div>
        )}

        <div>
          <label className="label" htmlFor="password">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            className="field"
            required
            autoComplete={mode === "login" ? "current-password" : "new-password"}
          />
          {mode === "register" && (
            <p className="mt-1.5 text-xs text-slate-500">
              At least 10 characters with an uppercase letter, a lowercase letter and a digit.
            </p>
          )}
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </p>
      )}

      <button type="submit" className="btn-primary mt-6 w-full" disabled={pending}>
        {pending ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}
      </button>

      <p className="mt-4 text-center text-sm text-slate-500">
        {mode === "login" ? (
          <>
            New to ECO Bus?{" "}
            <Link className="font-semibold text-emerald-700" href="/register">
              Create an account
            </Link>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <Link className="font-semibold text-emerald-700" href="/login">
              Sign in
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
