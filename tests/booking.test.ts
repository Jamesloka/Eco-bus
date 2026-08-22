import { afterEach, describe, expect, it, vi } from "vitest";
import { HOLD_MINUTES, bookingReference, holdExpiry, isHoldExpired, ticketSerial } from "@/lib/booking";

afterEach(() => {
  vi.useRealTimers();
});

describe("bookingReference", () => {
  it("uses the ECO- prefix and six unambiguous characters", () => {
    expect(bookingReference()).toMatch(/^ECO-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/);
  });

  it("excludes look-alike characters (I, O, 0, 1)", () => {
    const references = Array.from({ length: 200 }, () => bookingReference());
    expect(references.some((reference) => /[IO01]/.test(reference.slice(4)))).toBe(false);
  });

  it("is effectively unique across many calls", () => {
    const references = new Set(Array.from({ length: 500 }, () => bookingReference()));
    expect(references.size).toBeGreaterThan(490);
  });
});

describe("ticketSerial", () => {
  it("returns a url-safe serial long enough for the validation schema", () => {
    const serial = ticketSerial();
    expect(serial).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(serial.length).toBeGreaterThanOrEqual(8);
  });

  it("does not repeat", () => {
    expect(ticketSerial()).not.toBe(ticketSerial());
  });
});

describe("holdExpiry", () => {
  it("adds the hold window to the given time", () => {
    const from = new Date("2026-01-01T00:00:00.000Z");
    expect(holdExpiry(from).toISOString()).toBe("2026-01-01T00:10:00.000Z");
    expect(HOLD_MINUTES).toBe(10);
  });

  it("defaults to now", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T12:00:00.000Z"));
    expect(holdExpiry().toISOString()).toBe("2026-01-01T12:10:00.000Z");
  });
});

describe("isHoldExpired", () => {
  it("is true only for held bookings past their expiry", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T12:00:00.000Z"));

    expect(isHoldExpired({ status: "HELD", holdExpiresAt: new Date("2026-01-01T11:59:59.000Z") })).toBe(true);
    expect(isHoldExpired({ status: "HELD", holdExpiresAt: new Date("2026-01-01T12:00:01.000Z") })).toBe(false);
  });

  it("ignores bookings that are no longer held", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T12:00:00.000Z"));
    const past = new Date("2026-01-01T10:00:00.000Z");

    expect(isHoldExpired({ status: "CONFIRMED", holdExpiresAt: past })).toBe(false);
    expect(isHoldExpired({ status: "EXPIRED", holdExpiresAt: past })).toBe(false);
    expect(isHoldExpired({ status: "CANCELLED", holdExpiresAt: past })).toBe(false);
  });
});
