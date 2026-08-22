import { describe, expect, it } from "vitest";
import { buildSeatMap, seatCount } from "@/lib/seats";

describe("buildSeatMap", () => {
  it("produces rows x columns seats", () => {
    expect(buildSeatMap(10, 4)).toHaveLength(40);
  });

  it("labels seats by row number and column letter", () => {
    const seats = buildSeatMap(2, 3);
    expect(seats.map((seat) => seat.number)).toEqual(["1A", "1B", "1C", "2A", "2B", "2C"]);
  });

  it("marks the aisle after the middle column", () => {
    const seats = buildSeatMap(1, 4);
    expect(seats.filter((seat) => seat.aisleAfter).map((seat) => seat.number)).toEqual(["1B"]);
  });

  it("keeps zero-based column indexes alongside 1-based rows", () => {
    const [first, , , fourth] = buildSeatMap(2, 2);
    expect(first).toEqual({ number: "1A", row: 1, column: 0, aisleAfter: true });
    expect(fourth).toEqual({ number: "2B", row: 2, column: 1, aisleAfter: false });
  });

  it("returns no seats when there are no rows", () => {
    expect(buildSeatMap(0, 4)).toEqual([]);
  });

  it("generates unique seat numbers for the widest supported bus", () => {
    const numbers = buildSeatMap(20, 6).map((seat) => seat.number);
    expect(new Set(numbers).size).toBe(numbers.length);
  });
});

describe("seatCount", () => {
  it("multiplies rows by columns", () => {
    expect(seatCount(12, 4)).toBe(48);
  });

  it("agrees with the generated seat map", () => {
    expect(seatCount(7, 5)).toBe(buildSeatMap(7, 5).length);
  });
});
