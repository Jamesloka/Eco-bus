"use client";

import { useState } from "react";

type ScanResult = {
  result: string;
  reason?: string;
  ticket?: {
    serial: string;
    bookingSeat: {
      seatNumber: string;
      passengerName: string;
      booking: { reference: string; trip: { route: { origin: string; destination: string } } };
    };
  };
};

export function ScanForm() {
  const [serial, setSerial] = useState("");
  const [result, setResult] = useState<ScanResult | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);

    const response = await fetch("/api/tickets/validate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ serial: serial.trim() }),
    });
    setResult(await response.json());
    setPending(false);
    setSerial("");
  }

  const tone =
    result?.result === "VALID"
      ? "bg-emerald-50 text-emerald-800"
      : result?.result === "ALREADY_USED"
        ? "bg-amber-50 text-amber-800"
        : "bg-rose-50 text-rose-800";

  return (
    <div className="card p-6">
      <h2 className="text-lg font-semibold text-slate-900">Validate a ticket</h2>
      <p className="mt-1 text-sm text-slate-600">
        Scan the passenger QR code with a handheld scanner (it types the serial) or paste the serial below.
      </p>

      <form className="mt-4 flex gap-2" onSubmit={submit}>
        <input
          className="field"
          placeholder="Ticket serial"
          value={serial}
          onChange={(event) => setSerial(event.target.value)}
          autoFocus
          required
        />
        <button className="btn-primary" type="submit" disabled={pending || serial.trim().length < 8}>
          {pending ? "Checking…" : "Validate"}
        </button>
      </form>

      {result && (
        <div className={`mt-4 rounded-xl px-4 py-3 text-sm ${tone}`} role="status">
          <p className="font-semibold">{result.result.replace("_", " ")}</p>
          {result.reason && <p>{result.reason}</p>}
          {result.ticket && (
            <p className="mt-1">
              Seat {result.ticket.bookingSeat.seatNumber} · {result.ticket.bookingSeat.passengerName} ·{" "}
              {result.ticket.bookingSeat.booking.reference} ·{" "}
              {result.ticket.bookingSeat.booking.trip.route.origin} →{" "}
              {result.ticket.bookingSeat.booking.trip.route.destination}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
