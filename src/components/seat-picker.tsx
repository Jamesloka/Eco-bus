"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { SeatStatus } from "@/lib/seats";

type Seat = { number: string; row: number; column: number; aisleAfter: boolean; status: SeatStatus };

const MAX_SEATS = 6;

export function SeatPicker({
  tripId,
  fare,
  currency,
  isSignedIn,
  defaultPassengerName,
}: {
  tripId: string;
  fare: number;
  currency: string;
  isSignedIn: boolean;
  defaultPassengerName: string;
}) {
  const router = useRouter();
  const [seats, setSeats] = useState<Seat[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const response = await fetch(`/api/trips/${tripId}/seats`, { cache: "no-store" });
      const data = await response.json();
      if (!cancelled) setSeats(data.seats ?? []);
    }
    load();
    const timer = setInterval(load, 15_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [tripId]);

  const rows = useMemo(() => {
    const grouped = new Map<number, Seat[]>();
    for (const seat of seats) {
      grouped.set(seat.row, [...(grouped.get(seat.row) ?? []), seat]);
    }
    return [...grouped.entries()].sort((a, b) => a[0] - b[0]);
  }, [seats]);

  function toggle(seat: Seat) {
    if (seat.status !== "AVAILABLE") return;
    setError(null);
    setSelected((current) => {
      if (current.includes(seat.number)) return current.filter((number) => number !== seat.number);
      if (current.length >= MAX_SEATS) {
        setError(`You can book up to ${MAX_SEATS} seats at a time.`);
        return current;
      }
      setNames((existing) => ({
        ...existing,
        [seat.number]: existing[seat.number] ?? (current.length === 0 ? defaultPassengerName : ""),
      }));
      return [...current, seat.number];
    });
  }

  async function reserve() {
    setError(null);
    setPending(true);

    const response = await fetch("/api/bookings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        tripId,
        seats: selected.map((seatNumber) => ({
          seatNumber,
          passengerName: (names[seatNumber] ?? "").trim(),
        })),
      }),
    });
    const data = await response.json();
    setPending(false);

    if (!response.ok) {
      setError(data.issues?.[0]?.message ?? data.error ?? "Could not hold those seats");
      return;
    }
    router.push(`/bookings/${data.booking.reference}`);
  }

  const total = fare * selected.length;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="card p-6">
        <div className="mb-4 flex flex-wrap items-center gap-4 text-xs text-slate-600">
          <Legend className="border-emerald-200 bg-white" label="Available" />
          <Legend className="border-emerald-600 bg-emerald-600" label="Selected" />
          <Legend className="border-amber-300 bg-amber-200" label="On hold" />
          <Legend className="border-slate-300 bg-slate-300" label="Sold" />
        </div>

        <div className="mx-auto w-fit rounded-2xl border border-slate-200 p-4">
          <div className="mb-4 flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-400">
            <span>Driver</span>
            <span>Front</span>
          </div>

          <div className="space-y-2">
            {rows.map(([row, rowSeats]) => (
              <div key={row} className="flex items-center gap-2">
                <span className="w-5 text-xs text-slate-400">{row}</span>
                {rowSeats
                  .sort((a, b) => a.column - b.column)
                  .map((seat) => (
                    <div key={seat.number} className="flex items-center">
                      <button
                        type="button"
                        onClick={() => toggle(seat)}
                        disabled={seat.status !== "AVAILABLE"}
                        aria-pressed={selected.includes(seat.number)}
                        aria-label={`Seat ${seat.number} (${seat.status.toLowerCase()})`}
                        className={seatClass(seat, selected.includes(seat.number))}
                      >
                        {seat.number}
                      </button>
                      {seat.aisleAfter && <span className="w-6" />}
                    </div>
                  ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      <aside className="card h-fit p-6">
        <h2 className="text-lg font-semibold text-slate-900">Your selection</h2>

        {selected.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">Tap a seat on the map to start.</p>
        ) : (
          <div className="mt-4 space-y-4">
            {selected.map((seatNumber) => (
              <div key={seatNumber}>
                <label className="label" htmlFor={`passenger-${seatNumber}`}>
                  Passenger for seat {seatNumber}
                </label>
                <input
                  id={`passenger-${seatNumber}`}
                  className="field"
                  value={names[seatNumber] ?? ""}
                  onChange={(event) => setNames((current) => ({ ...current, [seatNumber]: event.target.value }))}
                  placeholder="Full name"
                />
              </div>
            ))}
          </div>
        )}

        <dl className="mt-6 space-y-1 border-t border-slate-100 pt-4 text-sm">
          <div className="flex justify-between text-slate-600">
            <dt>Seats</dt>
            <dd>{selected.length}</dd>
          </div>
          <div className="flex justify-between text-base font-semibold text-slate-900">
            <dt>Total</dt>
            <dd>
              {new Intl.NumberFormat("en-KE", { style: "currency", currency, maximumFractionDigits: 0 }).format(total)}
            </dd>
          </div>
        </dl>

        {error && (
          <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </p>
        )}

        {isSignedIn ? (
          <button
            type="button"
            className="btn-primary mt-5 w-full"
            disabled={pending || selected.length === 0 || selected.some((seat) => (names[seat] ?? "").trim().length < 2)}
            onClick={reserve}
          >
            {pending ? "Holding seats…" : "Hold seats & continue"}
          </button>
        ) : (
          <a className="btn-primary mt-5 w-full" href={`/login?next=/trips/${tripId}`}>
            Sign in to book
          </a>
        )}

        <p className="mt-3 text-xs text-slate-500">
          Seats are held for 10 minutes. If payment is not completed they are released automatically.
        </p>
      </aside>
    </div>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className={`h-4 w-4 rounded-sm border ${className}`} />
      {label}
    </span>
  );
}

function seatClass(seat: Seat, isSelected: boolean): string {
  const base = "h-10 w-10 rounded-lg border text-xs font-semibold transition";
  if (isSelected) return `${base} border-emerald-600 bg-emerald-600 text-white`;
  if (seat.status === "SOLD") return `${base} cursor-not-allowed border-slate-300 bg-slate-300 text-slate-500`;
  if (seat.status === "HELD") return `${base} cursor-not-allowed border-amber-300 bg-amber-200 text-amber-800`;
  return `${base} border-emerald-200 bg-white text-slate-700 hover:border-emerald-500 hover:bg-emerald-50`;
}
