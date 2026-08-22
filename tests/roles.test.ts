import { describe, expect, it } from "vitest";
import { ROLES, hasAtLeast, isRole, type Role } from "@/lib/roles";

describe("isRole", () => {
  it("accepts every declared role", () => {
    for (const role of ROLES) expect(isRole(role)).toBe(true);
  });

  it("rejects unknown or wrongly-cased values", () => {
    expect(isRole("admin")).toBe(false);
    expect(isRole("SUPERADMIN")).toBe(false);
    expect(isRole("")).toBe(false);
  });
});

describe("hasAtLeast", () => {
  it("treats a role as satisfying itself", () => {
    for (const role of ROLES) expect(hasAtLeast(role, role)).toBe(true);
  });

  it("lets higher ranks satisfy lower requirements", () => {
    expect(hasAtLeast("ADMIN", "PASSENGER")).toBe(true);
    expect(hasAtLeast("OPERATOR", "DRIVER")).toBe(true);
  });

  it("blocks lower ranks from higher requirements", () => {
    expect(hasAtLeast("PASSENGER", "DRIVER")).toBe(false);
    expect(hasAtLeast("DRIVER", "OPERATOR")).toBe(false);
    expect(hasAtLeast("OPERATOR", "ADMIN")).toBe(false);
  });

  it("orders the hierarchy PASSENGER < DRIVER < OPERATOR < ADMIN", () => {
    const ordered: Role[] = ["PASSENGER", "DRIVER", "OPERATOR", "ADMIN"];
    for (let i = 0; i < ordered.length; i += 1) {
      for (let j = 0; j < ordered.length; j += 1) {
        expect(hasAtLeast(ordered[i], ordered[j])).toBe(i >= j);
      }
    }
  });
});
