import type { NextRequest } from "next/server";
import { fromServiceResult, parseJsonBody, withSupabase } from "@/lib/server/api";
import { reserveListing } from "@/lib/server/repository";
import { reservePayloadSchema } from "@/lib/validation";
import { requireViewer } from "@/lib/server/auth";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return withSupabase(async () => {
    const auth = await requireViewer(["customer"]);
    if (!auth.ok) return auth.response;
    const body = await parseJsonBody(request, reservePayloadSchema);
    if (!body.ok) return body.response;
    const { id } = await params;
    // Reservations are always made in the signed-in customer's own name.
    return fromServiceResult(
      await reserveListing(decodeURIComponent(id), {
        customerName: auth.viewer.name,
        customerPhone: auth.viewer.phone || body.data.customerPhone,
        quantity: body.data.quantity,
        customerUserId: auth.viewer.id,
      }),
      201,
      400,
    );
  });
}
