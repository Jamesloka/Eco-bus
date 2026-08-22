"use client";

import dynamic from "next/dynamic";

// Leaflet touches `window` on import, so the map is client-only.
const LiveMap = dynamic(() => import("@/components/live-map").then((mod) => mod.LiveMap), {
  ssr: false,
  loading: () => <div className="card grid h-[520px] place-items-center text-slate-500">Loading live map…</div>,
});

export function LiveMapLoader({ tripId }: { tripId?: string }) {
  return <LiveMap tripId={tripId} />;
}
