import type { NextRequest } from "next/server";
import { fromServiceResult, parseJsonBody, withSupabase } from "@/lib/server/api";
import { markPickupVerified, updateClaimStatusById, verifyPickupCode } from "@/lib/server/repository";
import { updateClaimPayloadSchema } from "@/lib/validation";
import { requireViewer } from "@/lib/server/auth";
import { guardClaim } from "@/lib/server/guards";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return withSupabase(async () => {
    const auth = await requireViewer(["business", "ngo", "admin"]);
    if (!auth.ok) return auth.response;
    const body = await parseJsonBody(request, updateClaimPayloadSchema);
    if (!body.ok) return body.response;
    const claimId = decodeURIComponent((await params).id);
    const allowed = await guardClaim(auth.viewer, claimId, body.data.to);
    if (allowed) return allowed;

    // Pickup must be proven with the business's one-time handover code (admins may override).
    const verifyingPickup = body.data.to === "picked_up" && auth.viewer.role !== "admin";
    if (verifyingPickup) {
      const check = await verifyPickupCode(claimId, body.data.pickupCode);
      if (!check.ok) return fromServiceResult(check, 200, 400);
    }
    const result = await updateClaimStatusById(claimId, body.data.to, body.data.receivedQuantity, body.data.listingId);
    if (result.ok && verifyingPickup) {
      await markPickupVerified(claimId);
      const claim = result.data.claims.find((c) => c.id === claimId);
      if (claim) claim.pickupVerifiedAt = new Date().toISOString();
    }
    return fromServiceResult(result);
  });
}
