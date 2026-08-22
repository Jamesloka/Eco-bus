import { describe, expect, it } from "vitest";
import { bearing, etaMinutes, haversineKm, interpolate, pointAlongPath, type Point } from "@/lib/geo";

const nairobi: Point = { lat: -1.2921, lng: 36.8219 };
const nakuru: Point = { lat: -0.3031, lng: 36.08 };

describe("haversineKm", () => {
  it("returns zero for identical points", () => {
    expect(haversineKm(nairobi, nairobi)).toBe(0);
  });

  it("matches the great-circle Nairobi-Nakuru distance", () => {
    expect(haversineKm(nairobi, nakuru)).toBeCloseTo(137.5, 0);
  });

  it("is symmetric", () => {
    expect(haversineKm(nairobi, nakuru)).toBeCloseTo(haversineKm(nakuru, nairobi), 10);
  });

  it("measures one degree of latitude as ~111 km", () => {
    expect(haversineKm({ lat: 0, lng: 0 }, { lat: 1, lng: 0 })).toBeCloseTo(111.19, 1);
  });
});

describe("bearing", () => {
  it("returns 0 heading due north", () => {
    expect(bearing({ lat: 0, lng: 0 }, { lat: 1, lng: 0 })).toBeCloseTo(0, 6);
  });

  it("returns 90 heading due east", () => {
    expect(bearing({ lat: 0, lng: 0 }, { lat: 0, lng: 1 })).toBeCloseTo(90, 6);
  });

  it("normalises southward and westward headings into 0..360", () => {
    expect(bearing({ lat: 0, lng: 0 }, { lat: -1, lng: 0 })).toBeCloseTo(180, 6);
    expect(bearing({ lat: 0, lng: 0 }, { lat: 0, lng: -1 })).toBeCloseTo(270, 6);
  });
});

describe("interpolate", () => {
  it("returns the midpoint at fraction 0.5", () => {
    expect(interpolate({ lat: 0, lng: 0 }, { lat: 10, lng: 20 }, 0.5)).toEqual({ lat: 5, lng: 10 });
  });

  it("clamps fractions outside 0..1", () => {
    expect(interpolate({ lat: 0, lng: 0 }, { lat: 10, lng: 20 }, -5)).toEqual({ lat: 0, lng: 0 });
    expect(interpolate({ lat: 0, lng: 0 }, { lat: 10, lng: 20 }, 5)).toEqual({ lat: 10, lng: 20 });
  });
});

describe("pointAlongPath", () => {
  const path: Point[] = [
    { lat: 0, lng: 0 },
    { lat: 0, lng: 1 },
    { lat: 0, lng: 2 },
  ];

  it("throws on an empty path", () => {
    expect(() => pointAlongPath([], 0.5)).toThrow(/at least one point/);
  });

  it("returns the only point with zero heading for a single-point path", () => {
    expect(pointAlongPath([nairobi], 0.7)).toEqual({ point: nairobi, heading: 0 });
  });

  it("returns the start of the path at fraction 0", () => {
    const { point, heading } = pointAlongPath(path, 0);
    expect(point.lng).toBeCloseTo(0, 6);
    expect(heading).toBeCloseTo(90, 6);
  });

  it("lands on the shared vertex at fraction 0.5", () => {
    expect(pointAlongPath(path, 0.5).point.lng).toBeCloseTo(1, 6);
  });

  it("returns the end of the path at fraction 1", () => {
    expect(pointAlongPath(path, 1).point.lng).toBeCloseTo(2, 6);
  });

  it("clamps out-of-range fractions to the path ends", () => {
    expect(pointAlongPath(path, -2).point.lng).toBeCloseTo(0, 6);
    expect(pointAlongPath(path, 9).point.lng).toBeCloseTo(2, 6);
  });

  it("handles zero-length legs without dividing by zero", () => {
    const degenerate: Point[] = [
      { lat: 1, lng: 1 },
      { lat: 1, lng: 1 },
    ];
    const result = pointAlongPath(degenerate, 0.5);
    expect(result.point).toEqual({ lat: 1, lng: 1 });
    expect(Number.isNaN(result.heading)).toBe(false);
  });
});

describe("etaMinutes", () => {
  it("returns null when the bus is stationary or crawling", () => {
    expect(etaMinutes(10, 0)).toBeNull();
    expect(etaMinutes(10, 1)).toBeNull();
  });

  it("converts distance and speed into whole minutes", () => {
    expect(etaMinutes(60, 60)).toBe(60);
    expect(etaMinutes(30, 45)).toBe(40);
  });

  it("rounds to the nearest minute", () => {
    expect(etaMinutes(1, 61)).toBe(1);
  });
});
