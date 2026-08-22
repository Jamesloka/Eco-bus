import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { AppError, clientIp, errorResponse, json } from "@/lib/http";
import { AuthError } from "@/lib/auth";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("json", () => {
  it("defaults to status 200 and serialises the body", async () => {
    const response = json({ ok: true });
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ ok: true });
  });

  it("honours a custom status", () => {
    expect(json({ created: true }, 201).status).toBe(201);
  });
});

describe("errorResponse", () => {
  it("maps AuthError to its own status", async () => {
    const response = errorResponse(new AuthError("Authentication required", 401));
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: "Authentication required" });
  });

  it("maps AppError to its own status, defaulting to 400", async () => {
    expect(errorResponse(new AppError("Seat already taken")).status).toBe(400);

    const conflict = errorResponse(new AppError("Ticket already scanned", 409));
    expect(conflict.status).toBe(409);
    await expect(conflict.json()).resolves.toEqual({ error: "Ticket already scanned" });
  });

  it("maps ZodError to 422 with flattened issue paths", async () => {
    const schema = z.object({ seats: z.array(z.object({ seatNumber: z.string() })).min(1) });
    const parsed = schema.safeParse({ seats: [] });
    expect(parsed.success).toBe(false);

    const response = errorResponse(parsed.success ? null : parsed.error);
    expect(response.status).toBe(422);
    const body = (await response.json()) as { error: string; issues: { path: string; message: string }[] };
    expect(body.error).toBe("Invalid request");
    expect(body.issues[0].path).toBe("seats");
  });

  it("hides unexpected errors behind a 500 and logs them", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const boom = new Error("prisma exploded");

    const response = errorResponse(boom);

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({ error: "Unexpected server error" });
    expect(logged).toHaveBeenCalledWith(boom);
  });
});

describe("clientIp", () => {
  it("prefers the first x-forwarded-for hop", () => {
    const request = new Request("https://eco.example/api", {
      headers: { "x-forwarded-for": " 203.0.113.9 , 70.41.3.18 " },
    });
    expect(clientIp(request)).toBe("203.0.113.9");
  });

  it("falls back to x-real-ip", () => {
    const request = new Request("https://eco.example/api", { headers: { "x-real-ip": "198.51.100.7" } });
    expect(clientIp(request)).toBe("198.51.100.7");
  });

  it("returns \"unknown\" when no proxy headers are present", () => {
    expect(clientIp(new Request("https://eco.example/api"))).toBe("unknown");
  });
});
