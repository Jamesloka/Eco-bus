import { beforeEach, describe, expect, it, vi } from "vitest";

const create = vi.fn();

vi.mock("@/lib/prisma", () => ({ prisma: { auditLog: { create: (...args: unknown[]) => create(...args) } } }));

const { audit } = await import("@/lib/audit");

beforeEach(() => {
  create.mockReset();
  create.mockResolvedValue({ id: "log-1" });
});

describe("audit", () => {
  it("stores the full entry with metadata serialised as JSON", async () => {
    await audit({
      actorId: "user-1",
      action: "BOOKING_CONFIRMED",
      entity: "Booking",
      entityId: "booking-1",
      metadata: { seats: ["1A"] },
      ip: "203.0.113.9",
    });

    expect(create).toHaveBeenCalledWith({
      data: {
        actorId: "user-1",
        action: "BOOKING_CONFIRMED",
        entity: "Booking",
        entityId: "booking-1",
        metadata: JSON.stringify({ seats: ["1A"] }),
        ip: "203.0.113.9",
      },
    });
  });

  it("normalises omitted optional fields to null and empty metadata", async () => {
    await audit({ action: "LOGIN_FAILED", entity: "User" });

    expect(create).toHaveBeenCalledWith({
      data: { actorId: null, action: "LOGIN_FAILED", entity: "User", entityId: null, metadata: "", ip: null },
    });
  });
});
