import { createHash } from "crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/http";

const findUnique = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: { trackingDevice: { findUnique: (...args: unknown[]) => findUnique(...args) } },
}));

const { authenticateDevice, generateDeviceToken, hashDeviceToken } = await import("@/lib/device");

const requestWithToken = (token?: string) =>
  new Request("https://eco.example/api/tracking/ping", {
    headers: token === undefined ? {} : { authorization: token },
  });

beforeEach(() => {
  findUnique.mockReset();
});

describe("hashDeviceToken", () => {
  it("returns a stable sha256 hex digest", () => {
    expect(hashDeviceToken("token-abc")).toBe(createHash("sha256").update("token-abc").digest("hex"));
    expect(hashDeviceToken("token-abc")).toBe(hashDeviceToken("token-abc"));
  });

  it("produces different hashes for different tokens", () => {
    expect(hashDeviceToken("a")).not.toBe(hashDeviceToken("b"));
  });
});

describe("generateDeviceToken", () => {
  it("returns a url-safe token with its matching hash", () => {
    const { token, tokenHash } = generateDeviceToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(tokenHash).toBe(hashDeviceToken(token));
  });

  it("never repeats a token", () => {
    expect(generateDeviceToken().token).not.toBe(generateDeviceToken().token);
  });
});

describe("authenticateDevice", () => {
  it("rejects requests without a bearer token", async () => {
    await expect(authenticateDevice(requestWithToken())).rejects.toMatchObject({ status: 401 });
    await expect(authenticateDevice(requestWithToken("Basic abc"))).rejects.toBeInstanceOf(AppError);
    await expect(authenticateDevice(requestWithToken("Bearer   "))).rejects.toMatchObject({
      message: "Missing device token",
    });
    expect(findUnique).not.toHaveBeenCalled();
  });

  it("looks the device up by token hash, never the raw token", async () => {
    const device = { id: "device-1", revoked: false, bus: { id: "bus-1" } };
    findUnique.mockResolvedValue(device);

    await expect(authenticateDevice(requestWithToken("Bearer secret-token"))).resolves.toBe(device);
    expect(findUnique).toHaveBeenCalledWith({
      where: { tokenHash: hashDeviceToken("secret-token") },
      include: { bus: true },
    });
  });

  it("rejects unknown tokens", async () => {
    findUnique.mockResolvedValue(null);
    await expect(authenticateDevice(requestWithToken("Bearer nope"))).rejects.toMatchObject({
      status: 401,
      message: "Invalid device token",
    });
  });

  it("rejects revoked devices", async () => {
    findUnique.mockResolvedValue({ id: "device-1", revoked: true, bus: { id: "bus-1" } });
    await expect(authenticateDevice(requestWithToken("Bearer revoked"))).rejects.toMatchObject({ status: 401 });
  });
});
