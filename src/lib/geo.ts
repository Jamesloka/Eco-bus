export type Point = { lat: number; lng: number };

const EARTH_RADIUS_KM = 6371;

export function haversineKm(a: Point, b: Point): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.sin(dLng / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

export function bearing(a: Point, b: Point): number {
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function interpolate(a: Point, b: Point, fraction: number): Point {
  const t = Math.min(1, Math.max(0, fraction));
  return { lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t };
}

/** Position along a polyline expressed as a 0..1 fraction of total distance. */
export function pointAlongPath(path: Point[], fraction: number): { point: Point; heading: number } {
  if (path.length === 0) throw new Error("path must contain at least one point");
  if (path.length === 1) return { point: path[0], heading: 0 };

  const legs = path.slice(1).map((point, index) => haversineKm(path[index], point));
  const total = legs.reduce((sum, leg) => sum + leg, 0);
  let remaining = Math.min(1, Math.max(0, fraction)) * total;

  for (let i = 0; i < legs.length; i += 1) {
    if (remaining <= legs[i] || i === legs.length - 1) {
      const legFraction = legs[i] === 0 ? 0 : remaining / legs[i];
      return { point: interpolate(path[i], path[i + 1], legFraction), heading: bearing(path[i], path[i + 1]) };
    }
    remaining -= legs[i];
  }

  return { point: path[path.length - 1], heading: bearing(path[path.length - 2], path[path.length - 1]) };
}

export function etaMinutes(distanceKm: number, speedKph: number): number | null {
  if (speedKph <= 1) return null;
  return Math.round((distanceKm / speedKph) * 60);
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function toDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}
