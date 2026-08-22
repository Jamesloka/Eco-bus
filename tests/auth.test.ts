import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Role } from "@/lib/roles";

const cookieStore = {
  get: vi.fn(),
  set: vi.fn(),
  delete: vi.fn(),
};
const userFindUnique = vi.fn();

vi.mock("next/headers", () => ({ cookies: async () => cookieStore }));
vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: (...args: unknown[]) => userFindUnique(...args) } },
}));

const AUTH_SECRET = "test-secret-value-that-is-long-enough";
process.env.AUTH_SECRET = AUTH_SECRET;

const {
  AuthError,
  SESSION_COOKIE,
  createSession,
  destroySession,
  findUserByEmail,
  getSession,
  hashPassword,
  requireRole,
  requireUser,
  verifyPassword,
} = await import("@/lib/auth");

const user = { id: "user-1", email: "asha@example.com", name: "Asha", role: "PASSENGER" as Role };

/** Runs createSession and returns the JWT it wrote to the cookie store. */
async function issueToken(session = user): Promise<string> {
  cookieStore.set.mockClear();
  await createSession(session);
  return cookieStore.set.mock.calls[0][1] as string;
}

beforeEach(() => {
  process.env.AUTH_SECRET = AUTH_SECRET;
  cookieStore.get.mockReset();
  cookieStore.set.mockReset();
  cookieStore.delete.mockReset();
  userFindUnique.mockReset();
});

describe("password hashing", () => {
  it("produces a bcrypt hash that does not contain the plaintext", async () => {
    const hash = await hashPassword("Str0ngPassword");
    expect(hash).toMatch(/^\$2[aby]\$12\$/);
    expect(hash).not.toContain("Str0ngPassword");
  });

  it("verifies only the correct password", async () => {
    const hash = await hashPassword("Str0ngPassword");
    await expect(verifyPassword("Str0ngPassword", hash)).resolves.toBe(true);
    await expect(verifyPassword("wrong-password", hash)).resolves.toBe(false);
  });

  it("salts hashes so identical passwords differ", async () => {
    expect(await hashPassword("Str0ngPassword")).not.toBe(await hashPassword("Str0ngPassword"));
  });
});

describe("createSession", () => {
  it("writes a hardened, httpOnly session cookie", async () => {
    await createSession(user);

    const [name, token, options] = cookieStore.set.mock.calls[0];
    expect(name).toBe(SESSION_COOKIE);
    expect(token.split(".")).toHaveLength(3);
    expect(options).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/", maxAge: 8 * 60 * 60 });
  });

  it("throws when AUTH_SECRET is missing or too short", async () => {
    delete process.env.AUTH_SECRET;
    await expect(createSession(user)).rejects.toThrow(/AUTH_SECRET/);

    process.env.AUTH_SECRET = "too-short";
    await expect(createSession(user)).rejects.toThrow(/AUTH_SECRET/);
  });
});

describe("destroySession", () => {
  it("clears the session cookie", async () => {
    await destroySession();
    expect(cookieStore.delete).toHaveBeenCalledWith(SESSION_COOKIE);
  });
});

describe("getSession", () => {
  it("returns null when no cookie is present", async () => {
    cookieStore.get.mockReturnValue(undefined);
    await expect(getSession()).resolves.toBeNull();
  });

  it("round-trips the session user from a valid token", async () => {
    const token = await issueToken();
    cookieStore.get.mockReturnValue({ value: token });

    await expect(getSession()).resolves.toEqual(user);
  });

  it("returns null for a tampered token", async () => {
    const token = await issueToken();
    cookieStore.get.mockReturnValue({ value: `${token}x` });

    await expect(getSession()).resolves.toBeNull();
  });

  it("returns null when the token was signed with a different secret", async () => {
    const token = await issueToken();
    process.env.AUTH_SECRET = "a-completely-different-secret-value";
    cookieStore.get.mockReturnValue({ value: token });

    await expect(getSession()).resolves.toBeNull();
  });

  it("returns null when the token carries an unknown role", async () => {
    const token = await issueToken({ ...user, role: "SUPERUSER" as never });
    cookieStore.get.mockReturnValue({ value: token });

    await expect(getSession()).resolves.toBeNull();
  });
});

describe("requireUser", () => {
  it("returns the session user when signed in", async () => {
    cookieStore.get.mockReturnValue({ value: await issueToken() });
    await expect(requireUser()).resolves.toEqual(user);
  });

  it("throws a 401 AuthError when signed out", async () => {
    cookieStore.get.mockReturnValue(undefined);
    await expect(requireUser()).rejects.toMatchObject({ status: 401 });
    await expect(requireUser()).rejects.toBeInstanceOf(AuthError);
  });
});

describe("requireRole", () => {
  it("allows a role that outranks the requirement", async () => {
    cookieStore.get.mockReturnValue({ value: await issueToken({ ...user, role: "ADMIN" }) });
    await expect(requireRole("OPERATOR")).resolves.toMatchObject({ role: "ADMIN" });
  });

  it("throws a 403 AuthError for an insufficient role", async () => {
    cookieStore.get.mockReturnValue({ value: await issueToken() });
    await expect(requireRole("ADMIN")).rejects.toMatchObject({ status: 403, message: "Insufficient permissions" });
  });

  it("still throws 401 when there is no session at all", async () => {
    cookieStore.get.mockReturnValue(undefined);
    await expect(requireRole("ADMIN")).rejects.toMatchObject({ status: 401 });
  });
});

describe("findUserByEmail", () => {
  it("looks users up by lowercased email", async () => {
    userFindUnique.mockResolvedValue(user);

    await expect(findUserByEmail("Asha@Example.COM")).resolves.toBe(user);
    expect(userFindUnique).toHaveBeenCalledWith({ where: { email: "asha@example.com" } });
  });
});
