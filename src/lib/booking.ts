import { randomBytes, randomInt } from "crypto";

export const HOLD_MINUTES = 10;

export function bookingReference(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "ECO-";
  for (let i = 0; i < 6; i += 1) out += alphabet[randomInt(alphabet.length)];
  return out;
}

export function ticketSerial(): string {
  return randomBytes(16).toString("base64url");
}

export function holdExpiry(from: Date = new Date()): Date {
  return new Date(from.getTime() + HOLD_MINUTES * 60 * 1000);
}

export function isHoldExpired(booking: { status: string; holdExpiresAt: Date }): boolean {
  return booking.status === "HELD" && booking.holdExpiresAt.getTime() < Date.now();
}
