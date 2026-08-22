import { describe, expect, it } from "vitest";
import {
  createBookingSchema,
  createBusSchema,
  createTripSchema,
  loginSchema,
  paySchema,
  pingSchema,
  registerSchema,
  searchSchema,
  validateTicketSchema,
} from "@/lib/validation";

describe("registerSchema", () => {
  const valid = { name: "Asha Mwangi", email: "asha@example.com", phone: "+254712345678", password: "Str0ngPassword" };

  it("accepts a complete registration", () => {
    expect(registerSchema.parse(valid)).toMatchObject({ email: "asha@example.com" });
  });

  it("allows an omitted or empty phone", () => {
    expect(registerSchema.safeParse({ ...valid, phone: undefined }).success).toBe(true);
    expect(registerSchema.safeParse({ ...valid, phone: "" }).success).toBe(true);
  });

  it("rejects malformed phone numbers", () => {
    expect(registerSchema.safeParse({ ...valid, phone: "0712-345-678" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, phone: "12345" }).success).toBe(false);
  });

  it("rejects invalid emails and short names", () => {
    expect(registerSchema.safeParse({ ...valid, email: "not-an-email" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, name: "A" }).success).toBe(false);
  });

  it("enforces password length, case and digit rules", () => {
    const cases = ["Sh0rtPwd", "alllowercase1", "ALLUPPERCASE1", "NoDigitsHere"];
    for (const password of cases) {
      expect(registerSchema.safeParse({ ...valid, password }).success).toBe(false);
    }
  });
});

describe("loginSchema", () => {
  it("requires an email and a non-empty password", () => {
    expect(loginSchema.safeParse({ email: "a@b.com", password: "x" }).success).toBe(true);
    expect(loginSchema.safeParse({ email: "a@b.com", password: "" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "nope", password: "x" }).success).toBe(false);
  });
});

describe("searchSchema", () => {
  it("treats every field as optional", () => {
    expect(searchSchema.parse({})).toEqual({});
  });

  it("trims origin and destination", () => {
    expect(searchSchema.parse({ origin: "  Nairobi  ", destination: " Nakuru " })).toEqual({
      origin: "Nairobi",
      destination: "Nakuru",
    });
  });

  it("only accepts YYYY-MM-DD dates", () => {
    expect(searchSchema.safeParse({ date: "2026-03-09" }).success).toBe(true);
    expect(searchSchema.safeParse({ date: "09/03/2026" }).success).toBe(false);
  });
});

describe("createBookingSchema", () => {
  const seat = { seatNumber: "12A", passengerName: "Asha Mwangi" };

  it("accepts between one and six seats", () => {
    expect(createBookingSchema.safeParse({ tripId: "trip-1", seats: [seat] }).success).toBe(true);
    expect(createBookingSchema.safeParse({ tripId: "trip-1", seats: Array(6).fill(seat) }).success).toBe(true);
  });

  it("rejects empty or oversized seat selections", () => {
    expect(createBookingSchema.safeParse({ tripId: "trip-1", seats: [] }).success).toBe(false);
    expect(createBookingSchema.safeParse({ tripId: "trip-1", seats: Array(7).fill(seat) }).success).toBe(false);
  });

  it("rejects seat numbers outside the seat-map format", () => {
    for (const seatNumber of ["1G", "123A", "A1", "1a"]) {
      expect(createBookingSchema.safeParse({ tripId: "trip-1", seats: [{ ...seat, seatNumber }] }).success).toBe(false);
    }
  });

  it("trims passenger names and requires a trip id", () => {
    const parsed = createBookingSchema.parse({ tripId: "trip-1", seats: [{ ...seat, passengerName: " Asha  " }] });
    expect(parsed.seats[0].passengerName).toBe("Asha");
    expect(createBookingSchema.safeParse({ tripId: "", seats: [seat] }).success).toBe(false);
  });
});

describe("paySchema", () => {
  it("accepts the supported payment methods", () => {
    for (const method of ["CARD", "MOBILE_MONEY", "CASH_AT_COUNTER"]) {
      expect(paySchema.safeParse({ method, providerToken: "tok_123" }).success).toBe(true);
    }
  });

  it("rejects unknown methods and short provider tokens", () => {
    expect(paySchema.safeParse({ method: "CRYPTO", providerToken: "tok_123" }).success).toBe(false);
    expect(paySchema.safeParse({ method: "CARD", providerToken: "tok" }).success).toBe(false);
  });
});

describe("pingSchema", () => {
  it("defaults speed and heading to zero", () => {
    expect(pingSchema.parse({ lat: -1.2921, lng: 36.8219 })).toEqual({
      lat: -1.2921,
      lng: 36.8219,
      speedKph: 0,
      heading: 0,
    });
  });

  it("rejects out-of-range coordinates", () => {
    expect(pingSchema.safeParse({ lat: 91, lng: 0 }).success).toBe(false);
    expect(pingSchema.safeParse({ lat: 0, lng: 181 }).success).toBe(false);
  });

  it("bounds speed and heading", () => {
    expect(pingSchema.safeParse({ lat: 0, lng: 0, speedKph: -1 }).success).toBe(false);
    expect(pingSchema.safeParse({ lat: 0, lng: 0, speedKph: 201 }).success).toBe(false);
    expect(pingSchema.safeParse({ lat: 0, lng: 0, heading: 361 }).success).toBe(false);
  });

  it("requires recordedAt to be an ISO datetime when present", () => {
    expect(pingSchema.safeParse({ lat: 0, lng: 0, recordedAt: "2026-03-09T07:05:00.000Z" }).success).toBe(true);
    expect(pingSchema.safeParse({ lat: 0, lng: 0, recordedAt: "2026-03-09" }).success).toBe(false);
  });
});

describe("validateTicketSchema", () => {
  it("requires a serial of at least eight characters", () => {
    expect(validateTicketSchema.safeParse({ serial: "abcdefgh" }).success).toBe(true);
    expect(validateTicketSchema.safeParse({ serial: "short" }).success).toBe(false);
  });
});

describe("createBusSchema", () => {
  const valid = { plateNumber: " KDA 123A ", model: "Scania Irizar", seatRows: 12, seatColumns: 4 };

  it("trims text fields and defaults amenities to empty", () => {
    expect(createBusSchema.parse(valid)).toEqual({
      plateNumber: "KDA 123A",
      model: "Scania Irizar",
      seatRows: 12,
      seatColumns: 4,
      amenities: "",
    });
  });

  it("keeps the seat layout within the supported range", () => {
    expect(createBusSchema.safeParse({ ...valid, seatRows: 3 }).success).toBe(false);
    expect(createBusSchema.safeParse({ ...valid, seatRows: 21 }).success).toBe(false);
    expect(createBusSchema.safeParse({ ...valid, seatColumns: 1 }).success).toBe(false);
    expect(createBusSchema.safeParse({ ...valid, seatColumns: 7 }).success).toBe(false);
  });

  it("rejects fractional seat layouts and short plate numbers", () => {
    expect(createBusSchema.safeParse({ ...valid, seatRows: 12.5 }).success).toBe(false);
    expect(createBusSchema.safeParse({ ...valid, plateNumber: "KD" }).success).toBe(false);
  });
});

describe("createTripSchema", () => {
  const valid = { routeId: "route-1", busId: "bus-1", departAt: "2026-03-09T07:05:00.000Z", fare: 1500 };

  it("accepts a well-formed trip", () => {
    expect(createTripSchema.safeParse(valid).success).toBe(true);
  });

  it("requires a positive, bounded fare", () => {
    expect(createTripSchema.safeParse({ ...valid, fare: 0 }).success).toBe(false);
    expect(createTripSchema.safeParse({ ...valid, fare: -100 }).success).toBe(false);
    expect(createTripSchema.safeParse({ ...valid, fare: 100001 }).success).toBe(false);
  });

  it("requires an ISO departure timestamp and ids", () => {
    expect(createTripSchema.safeParse({ ...valid, departAt: "2026-03-09 07:05" }).success).toBe(false);
    expect(createTripSchema.safeParse({ ...valid, busId: "" }).success).toBe(false);
  });
});
