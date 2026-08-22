import { prisma } from "@/lib/prisma";
import { createSession, hashPassword } from "@/lib/auth";
import { registerSchema } from "@/lib/validation";
import { AppError, clientIp, errorResponse, json } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { audit } from "@/lib/audit";

export async function POST(request: Request) {
  try {
    const ip = clientIp(request);
    enforceRateLimit(`register:${ip}`, 5, 60_000);

    const body = registerSchema.parse(await request.json());
    const email = body.email.toLowerCase();

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) throw new AppError("An account with that email already exists", 409);

    const user = await prisma.user.create({
      data: {
        name: body.name,
        email,
        phone: body.phone || null,
        passwordHash: await hashPassword(body.password),
        role: "PASSENGER",
      },
    });

    await createSession({ id: user.id, email: user.email, name: user.name, role: "PASSENGER" });
    await audit({ actorId: user.id, action: "auth.register", entity: "User", entityId: user.id, ip });

    return json({ id: user.id, name: user.name, email: user.email, role: user.role }, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
