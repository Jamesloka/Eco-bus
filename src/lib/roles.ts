export const ROLES = ["PASSENGER", "DRIVER", "OPERATOR", "ADMIN"] as const;

export type Role = (typeof ROLES)[number];

const RANK: Record<Role, number> = {
  PASSENGER: 0,
  DRIVER: 1,
  OPERATOR: 2,
  ADMIN: 3,
};

export function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}

export function hasAtLeast(role: Role, required: Role): boolean {
  return RANK[role] >= RANK[required];
}
