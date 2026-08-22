"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";

export type Vehicle = {
  busId: string;
  plateNumber: string;
  model: string;
  lat: number;
  lng: number;
  speedKph: number;
  heading: number;
  recordedAt: string;
  stale: boolean;
  distanceToDestinationKm: number | null;
  etaMinutes: number | null;
  trip: {
    id: string;
    status: string;
    routeCode: string;
    origin: string;
    destination: string;
    stops: { name: string; lat: number; lng: number }[];
  } | null;
};

const POLL_MS = 5000;

export function LiveMap({ tripId }: { tripId?: string }) {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function poll() {
      try {
        const query = tripId ? `?tripId=${encodeURIComponent(tripId)}` : "";
        const response = await fetch(`/api/tracking/live${query}`, { cache: "no-store" });
        const data = await response.json();
        if (cancelled) return;
        setVehicles(data.vehicles ?? []);
        setUpdatedAt(data.generatedAt ?? null);
        setError(null);
      } catch {
        if (!cancelled) setError("Live feed unavailable — retrying…");
      }
    }

    poll();
    const timer = setInterval(poll, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [tripId]);

  const center = useMemo<[number, number]>(() => {
    if (vehicles.length > 0) return [vehicles[0].lat, vehicles[0].lng];
    return [-1.2921, 36.8219];
  }, [vehicles]);

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <div className="card overflow-hidden">
        <MapContainer center={center} zoom={8} scrollWheelZoom className="h-[520px] w-full">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <FitToVehicles vehicles={vehicles} />

          {vehicles.map((vehicle) => (
            <div key={vehicle.busId}>
              {vehicle.trip && vehicle.trip.stops.length > 1 && (
                <Polyline
                  positions={vehicle.trip.stops.map((stop) => [stop.lat, stop.lng] as [number, number])}
                  pathOptions={{ color: "#059669", weight: 3, opacity: 0.5 }}
                />
              )}
              <Marker position={[vehicle.lat, vehicle.lng]} icon={busIcon(vehicle.stale)}>
                <Popup>
                  <strong>{vehicle.plateNumber}</strong>
                  <br />
                  {vehicle.trip ? `${vehicle.trip.origin} → ${vehicle.trip.destination}` : "No active trip"}
                  <br />
                  {Math.round(vehicle.speedKph)} km/h
                  {vehicle.etaMinutes !== null && <> · ETA {vehicle.etaMinutes} min</>}
                </Popup>
              </Marker>
            </div>
          ))}
        </MapContainer>
      </div>

      <aside className="card h-fit p-5">
        <h2 className="text-lg font-semibold text-slate-900">Buses on the road</h2>
        <p className="text-xs text-slate-500">
          {error ?? (updatedAt ? `Updated ${new Date(updatedAt).toLocaleTimeString()}` : "Connecting…")}
        </p>

        <ul className="mt-4 space-y-3">
          {vehicles.length === 0 && <li className="text-sm text-slate-500">No buses are reporting right now.</li>}
          {vehicles.map((vehicle) => (
            <li key={vehicle.busId} className="rounded-xl border border-slate-100 p-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900">{vehicle.plateNumber}</span>
                <span className={`badge ${vehicle.stale ? "bg-slate-100 text-slate-500" : "bg-emerald-50 text-emerald-700"}`}>
                  {vehicle.stale ? "Signal lost" : "Live"}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-600">
                {vehicle.trip ? `${vehicle.trip.routeCode}: ${vehicle.trip.origin} → ${vehicle.trip.destination}` : "Idle"}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {Math.round(vehicle.speedKph)} km/h
                {vehicle.distanceToDestinationKm !== null && <> · {vehicle.distanceToDestinationKm} km to go</>}
                {vehicle.etaMinutes !== null && <> · ETA {vehicle.etaMinutes} min</>}
              </p>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}

const FOLLOW_MAX_ZOOM = 12;

function FitToVehicles({ vehicles }: { vehicles: Vehicle[] }) {
  const map = useMap();
  const fitted = useRef(false);
  const following = useRef(true);
  const programmatic = useRef(false);

  useEffect(() => {
    const stopFollowing = () => {
      if (!programmatic.current) following.current = false;
    };
    const clearProgrammatic = () => {
      programmatic.current = false;
    };
    map.on("dragstart", stopFollowing);
    map.on("zoomstart", stopFollowing);
    map.on("moveend", clearProgrammatic);
    return () => {
      map.off("dragstart", stopFollowing);
      map.off("zoomstart", stopFollowing);
      map.off("moveend", clearProgrammatic);
    };
  }, [map]);

  useEffect(() => {
    if (vehicles.length === 0) return;
    const bounds = L.latLngBounds(vehicles.map((vehicle) => [vehicle.lat, vehicle.lng] as [number, number]));

    if (!fitted.current) {
      programmatic.current = true;
      map.fitBounds(bounds.pad(0.4), { maxZoom: FOLLOW_MAX_ZOOM });
      fitted.current = true;
      return;
    }

    if (!following.current || map.getBounds().contains(bounds)) return;
    programmatic.current = true;
    map.flyToBounds(bounds.pad(0.4), { maxZoom: FOLLOW_MAX_ZOOM, duration: 0.75 });
  }, [map, vehicles]);

  return null;
}

function busIcon(stale: boolean): L.DivIcon {
  const color = stale ? "#94a3b8" : "#059669";
  return L.divIcon({
    className: "",
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:${color};border:3px solid white;box-shadow:0 1px 6px rgba(0,0,0,.35);display:grid;place-items:center;color:white;font:700 11px sans-serif">BUS</div>`,
  });
}
