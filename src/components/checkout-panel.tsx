"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const METHODS = [
  { value: "MOBILE_MONEY", label: "Mobile money" },
  { value: "CARD", label: "Card" },
  { value: "CASH_AT_COUNTER", label: "Pay at counter" },
] as const;

export function CheckoutPanel({ reference, holdExpiresAt }: { reference: string; holdExpiresAt: string }) {
  const router = useRouter();
  const [method, setMethod] = useState<(typeof METHODS)[number]["value"]>("MOBILE_MONEY");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(() => remaining(holdExpiresAt));

  useEffect(() => {
    const timer = setInterval(() => setSecondsLeft(remaining(holdExpiresAt)), 1000);
    return () => clearInterval(timer);
  }, [holdExpiresAt]);

  async function pay() {
    setPending(true);
    setError(null);

    const response = await fetch(`/api/bookings/${reference}/pay`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      // A real integration replaces this with a token returned by the payment provider SDK.
      body: JSON.stringify({ method, providerToken: `demo-${crypto.randomUUID()}` }),
    });
    const data = await response.json();
    setPending(false);

    if (!response.ok) {
      setError(data.error ?? "Payment failed");
      return;
    }
    router.refresh();
  }

  const expired = secondsLeft <= 0;

  return (
    <div className="card p-6">
      <h2 className="text-lg font-semibold text-slate-900">Complete payment</h2>
      <p className={expired ? "mt-1 text-sm font-semibold text-rose-600" : "mt-1 text-sm text-slate-600"}>
        {expired ? "This hold has expired — please choose seats again." : `Seats held for ${format(secondsLeft)}`}
      </p>

      <fieldset className="mt-4 space-y-2" disabled={expired}>
        <legend className="label">Payment method</legend>
        {METHODS.map((option) => (
          <label
            key={option.value}
            className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 px-3 py-2.5 text-sm hover:border-emerald-400"
          >
            <input
              type="radio"
              name="method"
              value={option.value}
              checked={method === option.value}
              onChange={() => setMethod(option.value)}
              className="accent-emerald-600"
            />
            {option.label}
          </label>
        ))}
      </fieldset>

      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </p>
      )}

      <button type="button" className="btn-primary mt-5 w-full" onClick={pay} disabled={pending || expired}>
        {pending ? "Processing…" : "Pay & get e-tickets"}
      </button>
      <p className="mt-3 text-xs text-slate-500">
        Card details are never handled by ECO Bus servers — payment is tokenised by the provider.
      </p>
    </div>
  );
}

function remaining(iso: string): number {
  return Math.max(0, Math.floor((new Date(iso).getTime() - Date.now()) / 1000));
}

function format(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}
