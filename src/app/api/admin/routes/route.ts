import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { errorResponse, json } from "@/lib/http";

export async function GET() {
  try {
    await requireRole("OPERATOR");
    const routes = await prisma.route.findMany({
      include: { stops: { orderBy: { sequence: "asc" } } },
      orderBy: { code: "asc" },
    });
    return json({ routes });
  } catch (error) {
    return errorResponse(error);
  }
}
