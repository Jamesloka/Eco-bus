import { getSession } from "@/lib/auth";
import { errorResponse, json } from "@/lib/http";

export async function GET() {
  try {
    return json({ user: await getSession() });
  } catch (error) {
    return errorResponse(error);
  }
}
