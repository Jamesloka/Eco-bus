import { describe, expect, it } from "vitest";
import { CURRENCY, formatDateTime, formatDuration, formatMoney, formatTime } from "@/lib/format";

describe("formatMoney", () => {
  it("renders whole units of the configured currency", () => {
    const formatted = formatMoney(1500);
    expect(formatted).toContain("1,500");
    expect(formatted).not.toContain(".");
  });

  it("defaults to KES", () => {
    expect(CURRENCY).toBe("KES");
  });

  it("handles zero and negative amounts", () => {
    expect(formatMoney(0)).toContain("0");
    expect(formatMoney(-250)).toContain("250");
  });
});

describe("formatDateTime", () => {
  it("formats a Date in UTC with medium date and short time", () => {
    expect(formatDateTime(new Date("2026-03-09T07:05:00.000Z"))).toBe("9 Mar 2026, 07:05");
  });

  it("accepts an ISO string", () => {
    expect(formatDateTime("2026-12-31T23:45:00.000Z")).toBe("31 Dec 2026, 23:45");
  });
});

describe("formatTime", () => {
  it("returns only the UTC time component", () => {
    expect(formatTime(new Date("2026-03-09T07:05:00.000Z"))).toBe("07:05");
    expect(formatTime("2026-03-09T19:30:00.000Z")).toBe("19:30");
  });
});

describe("formatDuration", () => {
  it("shows minutes only under an hour", () => {
    expect(formatDuration(0)).toBe("0m");
    expect(formatDuration(45)).toBe("45m");
  });

  it("splits hours and minutes", () => {
    expect(formatDuration(60)).toBe("1h 0m");
    expect(formatDuration(155)).toBe("2h 35m");
  });
});
