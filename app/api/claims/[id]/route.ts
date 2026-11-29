import type { NextRequest } from "next/server";
import { fromServiceResult, parseJsonBody, withSupabase } from "@/lib/server/api";
import { updateClaimStatusById } from "@/lib/server/repository";
import { updateClaimPayloadSchema } from "@/lib/validation";
import { requireViewer } from "@/lib/server/auth";
import { guardClaim } from "@/lib/server/guards";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return withSupabase(async () => {
    const auth = await requireViewer(["business", "ngo", "admin"]);
    if (!auth.ok) return auth.response;
    const body = await parseJsonBody(request, updateClaimPayloadSchema);
    if (!body.ok) return body.response;
    const { id } = await params;
    const allowed = await guardClaim(auth.viewer, decodeURIComponent(id), body.data.to);
    if (allowed) return allowed;
    return fromServiceResult(
      await updateClaimStatusById(decodeURIComponent(id), body.data.to, body.data.receivedQuantity, body.data.listingId),
    );
  });
}
