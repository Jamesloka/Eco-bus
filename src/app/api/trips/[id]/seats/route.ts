import { errorResponse, json } from "@/lib/http";
import { tripSeatMap } from "@/lib/trips";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    return json({ seats: await tripSeatMap(id) });
  } catch (error) {
    return errorResponse(error);
  }
}
