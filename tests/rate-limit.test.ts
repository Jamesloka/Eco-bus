import { afterEach, describe, expect, it, vi } from "vitest";
import { RateLimitError, enforceRateLimit, rateLimit } from "@/lib/rate-limit";

let keyCounter = 0;
const uniqueKey = () => `key-${(keyCounter += 1)}-${Math.random()}`;

afterEach(() => {
  vi.useRealTimers();
});

describe("rateLimit", () => {
  it("allows the first request and reports the remaining budget", () => {
    expect(rateLimit(uniqueKey(), 3, 1000)).toEqual({ allowed: true, remaining: 2, retryAfterSeconds: 0 });
  });

  it("counts down remaining requests inside the window", () => {
    const key = uniqueKey();
    expect(rateLimit(key, 3, 60_000).remaining).toBe(2);
    expect(rateLimit(key, 3, 60_000).remaining).toBe(1);
    expect(rateLimit(key, 3, 60_000).remaining).toBe(0);
  });

  it("blocks requests over the limit and reports retry-after", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
    const key = uniqueKey();

    rateLimit(key, 1, 30_000);
    const blocked = rateLimit(key, 1, 30_000);

    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBe(30);
  });

  it("starts a fresh window once the previous one has elapsed", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
    const key = uniqueKey();

    rateLimit(key, 1, 1000);
    expect(rateLimit(key, 1, 1000).allowed).toBe(false);

    vi.advanceTimersByTime(1001);
    expect(rateLimit(key, 1, 1000)).toEqual({ allowed: true, remaining: 0, retryAfterSeconds: 0 });
  });

  it("tracks each key independently", () => {
    const first = uniqueKey();
    const second = uniqueKey();

    rateLimit(first, 1, 60_000);
    expect(rateLimit(first, 1, 60_000).allowed).toBe(false);
    expect(rateLimit(second, 1, 60_000).allowed).toBe(true);
  });
});

describe("enforceRateLimit", () => {
  it("returns silently while under the limit", () => {
    expect(() => enforceRateLimit(uniqueKey(), 2, 60_000)).not.toThrow();
  });

  it("throws a 429 RateLimitError carrying retry-after once exceeded", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
    const key = uniqueKey();

    enforceRateLimit(key, 1, 5000);

    try {
      enforceRateLimit(key, 1, 5000);
      expect.unreachable("expected a RateLimitError");
    } catch (error) {
      expect(error).toBeInstanceOf(RateLimitError);
      const rateLimitError = error as RateLimitError;
      expect(rateLimitError.status).toBe(429);
      expect(rateLimitError.retryAfterSeconds).toBe(5);
      expect(rateLimitError.message).toBe("Too many requests. Retry in 5s.");
    }
  });
});
