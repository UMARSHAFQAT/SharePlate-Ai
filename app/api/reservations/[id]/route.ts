import type { NextRequest } from "next/server";
import { fromServiceResult, parseJsonBody, withSupabase } from "@/lib/server/api";
import { updateReservationStatus } from "@/lib/server/repository";
import { updateReservationPayloadSchema } from "@/lib/validation";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return withSupabase(async () => {
    const body = await parseJsonBody(request, updateReservationPayloadSchema);
    if (!body.ok) return body.response;
    const { id } = await params;
    return fromServiceResult(await updateReservationStatus(decodeURIComponent(id), body.data.to, body.data.listingId));
  });
}
