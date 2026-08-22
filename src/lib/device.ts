import { createHash, randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/http";

export function generateDeviceToken(): { token: string; tokenHash: string } {
  const token = randomBytes(24).toString("base64url");
  return { token, tokenHash: hashDeviceToken(token) };
}

export function hashDeviceToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function authenticateDevice(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) throw new AppError("Missing device token", 401);

  const device = await prisma.trackingDevice.findUnique({
    where: { tokenHash: hashDeviceToken(token) },
    include: { bus: true },
  });
  if (!device || device.revoked) throw new AppError("Invalid device token", 401);
  return device;
}
