import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth";
import { config, middleware } from "@/middleware";

function request(pathname: string, options: { session?: boolean } = {}): NextRequest {
  const nextRequest = new NextRequest(new URL(`https://eco.example${pathname}`));
  if (options.session) nextRequest.cookies.set(SESSION_COOKIE, "a-token");
  return nextRequest;
}

describe("middleware", () => {
  it("redirects signed-out visitors away from protected pages, preserving the destination", () => {
    const response = middleware(request("/bookings/ECO-ABC123"));

    expect(response.status).toBe(307);
    const location = new URL(response.headers.get("location") as string);
    expect(location.pathname).toBe("/login");
    expect(location.searchParams.get("next")).toBe("/bookings/ECO-ABC123");
  });

  it("guards the admin area too", () => {
    expect(middleware(request("/admin")).headers.get("location")).toContain("/login");
  });

  it("lets signed-in users through to protected pages", () => {
    expect(middleware(request("/admin", { session: true })).headers.get("location")).toBeNull();
  });

  it("leaves public pages alone", () => {
    for (const pathname of ["/", "/search", "/login", "/track"]) {
      expect(middleware(request(pathname)).headers.get("location")).toBeNull();
    }
  });

  it("sets security headers on both redirects and pass-throughs", () => {
    for (const response of [middleware(request("/bookings")), middleware(request("/"))]) {
      expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
      expect(response.headers.get("X-Frame-Options")).toBe("DENY");
      expect(response.headers.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
      expect(response.headers.get("Cross-Origin-Opener-Policy")).toBe("same-origin");
      expect(response.headers.get("Content-Security-Policy")).toContain("default-src 'self'");
    }
  });

  it("allows only OpenStreetMap tiles as remote images", () => {
    const csp = middleware(request("/track")).headers.get("Content-Security-Policy") as string;
    expect(csp).toContain("img-src 'self' data: https://*.tile.openstreetmap.org");
    expect(csp).toContain("frame-ancestors 'none'");
  });

  it("skips Next.js internals in its matcher", () => {
    expect(config.matcher).toEqual(["/((?!_next/static|_next/image|favicon.ico).*)"]);
  });
});
