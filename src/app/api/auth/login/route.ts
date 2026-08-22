import { createSession, verifyPassword, findUserByEmail } from "@/lib/auth";
import { loginSchema } from "@/lib/validation";
import { AppError, clientIp, errorResponse, json } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { isRole } from "@/lib/roles";
import { audit } from "@/lib/audit";

export async function POST(request: Request) {
  try {
    const ip = clientIp(request);
    const body = loginSchema.parse(await request.json());
    enforceRateLimit(`login:${ip}`, 10, 60_000);
    enforceRateLimit(`login:${body.email.toLowerCase()}`, 5, 60_000);

    const user = await findUserByEmail(body.email);
    const passwordOk = user ? await verifyPassword(body.password, user.passwordHash) : false;
    if (!user || !passwordOk || !isRole(user.role)) {
      // Same message for unknown email and wrong password: no account enumeration.
      throw new AppError("Invalid email or password", 401);
    }

    await createSession({ id: user.id, email: user.email, name: user.name, role: user.role });
    await audit({ actorId: user.id, action: "auth.login", entity: "User", entityId: user.id, ip });

    return json({ id: user.id, name: user.name, email: user.email, role: user.role });
  } catch (error) {
    return errorResponse(error);
  }
}
