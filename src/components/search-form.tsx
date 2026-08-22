"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function SearchForm({
  origins,
  destinations,
  defaults,
}: {
  origins: string[];
  destinations: string[];
  defaults?: { origin?: string; destination?: string; date?: string };
}) {
  const router = useRouter();
  const [origin, setOrigin] = useState(defaults?.origin ?? "");
  const [destination, setDestination] = useState(defaults?.destination ?? "");
  const [date, setDate] = useState(defaults?.date ?? new Date().toISOString().slice(0, 10));

  return (
    <form
      className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]"
      onSubmit={(event) => {
        event.preventDefault();
        const params = new URLSearchParams();
        if (origin) params.set("origin", origin);
        if (destination) params.set("destination", destination);
        if (date) params.set("date", date);
        router.push(`/search?${params.toString()}`);
      }}
    >
      <div>
        <label className="label" htmlFor="origin">
          From
        </label>
        <select id="origin" className="field" value={origin} onChange={(e) => setOrigin(e.target.value)}>
          <option value="">Any town</option>
          {origins.map((town) => (
            <option key={town} value={town}>
              {town}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="label" htmlFor="destination">
          To
        </label>
        <select
          id="destination"
          className="field"
          value={destination}
          onChange={(e) => setDestination(e.target.value)}
        >
          <option value="">Any town</option>
          {destinations.map((town) => (
            <option key={town} value={town}>
              {town}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="label" htmlFor="date">
          Travel date
        </label>
        <input
          id="date"
          type="date"
          className="field"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </div>

      <div className="flex items-end">
        <button type="submit" className="btn-primary w-full lg:w-auto">
          Search trips
        </button>
      </div>
    </form>
  );
}
