import { beforeEach, describe, expect, it, vi } from "vitest";

const bookingFindMany = vi.fn();
const bookingUpdateMany = vi.fn();
const bookingSeatDeleteMany = vi.fn();
const bookingSeatFindMany = vi.fn();
const tripFindUnique = vi.fn();
const transaction = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    booking: {
      findMany: (...args: unknown[]) => bookingFindMany(...args),
      updateMany: (...args: unknown[]) => bookingUpdateMany(...args),
    },
    bookingSeat: {
      deleteMany: (...args: unknown[]) => bookingSeatDeleteMany(...args),
      findMany: (...args: unknown[]) => bookingSeatFindMany(...args),
    },
    trip: { findUnique: (...args: unknown[]) => tripFindUnique(...args) },
    $transaction: (...args: unknown[]) => transaction(...args),
  },
}));

const { availableSeatCount, releaseExpiredHolds, tripSeatMap } = await import("@/lib/trips");

const bus = { seatRows: 2, seatColumns: 2 };

beforeEach(() => {
  for (const mock of [
    bookingFindMany,
    bookingUpdateMany,
    bookingSeatDeleteMany,
    bookingSeatFindMany,
    tripFindUnique,
    transaction,
  ]) {
    mock.mockReset();
  }
  bookingFindMany.mockResolvedValue([]);
  bookingSeatFindMany.mockResolvedValue([]);
  transaction.mockResolvedValue([]);
  tripFindUnique.mockResolvedValue({ id: "trip-1", bus });
});

describe("releaseExpiredHolds", () => {
  it("does nothing when no holds have expired", async () => {
    await expect(releaseExpiredHolds("trip-1")).resolves.toBe(0);
    expect(transaction).not.toHaveBeenCalled();
  });

  it("expires held bookings and frees their seats in one transaction", async () => {
    bookingFindMany.mockResolvedValue([{ id: "booking-1" }, { id: "booking-2" }]);

    await expect(releaseExpiredHolds("trip-1")).resolves.toBe(2);

    expect(transaction).toHaveBeenCalledTimes(1);
    expect(bookingSeatDeleteMany).toHaveBeenCalledWith({ where: { bookingId: { in: ["booking-1", "booking-2"] } } });
    expect(bookingUpdateMany).toHaveBeenCalledWith({
      where: { id: { in: ["booking-1", "booking-2"] } },
      data: { status: "EXPIRED" },
    });
  });

  it("scopes the sweep to a trip when given one", async () => {
    await releaseExpiredHolds("trip-1");
    expect(bookingFindMany.mock.calls[0][0].where).toMatchObject({ status: "HELD", tripId: "trip-1" });
  });

  it("sweeps every trip when no trip id is given", async () => {
    await releaseExpiredHolds();
    expect(bookingFindMany.mock.calls[0][0].where).not.toHaveProperty("tripId");
  });
});

describe("tripSeatMap", () => {
  it("returns an empty map for an unknown trip", async () => {
    tripFindUnique.mockResolvedValue(null);
    await expect(tripSeatMap("missing")).resolves.toEqual([]);
  });

  it("marks every seat available when nothing is booked", async () => {
    const seats = await tripSeatMap("trip-1");
    expect(seats).toHaveLength(4);
    expect(seats.every((seat) => seat.status === "AVAILABLE")).toBe(true);
  });

  it("marks confirmed bookings SOLD and pending ones HELD", async () => {
    bookingSeatFindMany.mockResolvedValue([
      { seatNumber: "1A", booking: { status: "CONFIRMED" } },
      { seatNumber: "2B", booking: { status: "HELD" } },
    ]);

    const byNumber = new Map((await tripSeatMap("trip-1")).map((seat) => [seat.number, seat.status]));

    expect(byNumber.get("1A")).toBe("SOLD");
    expect(byNumber.get("2B")).toBe("HELD");
    expect(byNumber.get("1B")).toBe("AVAILABLE");
  });

  it("releases expired holds before reading the map", async () => {
    bookingFindMany.mockResolvedValue([{ id: "booking-1" }]);
    await tripSeatMap("trip-1");
    expect(transaction).toHaveBeenCalledTimes(1);
  });
});

describe("availableSeatCount", () => {
  it("counts only available seats", async () => {
    bookingSeatFindMany.mockResolvedValue([
      { seatNumber: "1A", booking: { status: "CONFIRMED" } },
      { seatNumber: "1B", booking: { status: "HELD" } },
    ]);

    await expect(availableSeatCount("trip-1")).resolves.toBe(2);
  });

  it("returns zero for an unknown trip", async () => {
    tripFindUnique.mockResolvedValue(null);
    await expect(availableSeatCount("missing")).resolves.toBe(0);
  });
});
