import type { NextRequest } from "next/server";
import { fromServiceResult, parseJsonBody, withSupabase } from "@/lib/server/api";
import { updateClaimStatusById } from "@/lib/server/repository";
import { updateClaimPayloadSchema } from "@/lib/validation";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return withSupabase(async () => {
    const body = await parseJsonBody(request, updateClaimPayloadSchema);
    if (!body.ok) return body.response;
    const { id } = await params;
    return fromServiceResult(
      await updateClaimStatusById(decodeURIComponent(id), body.data.to, body.data.receivedQuantity, body.data.listingId),
    );
  });
}
