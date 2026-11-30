import type { NextRequest } from "next/server";
import { fromServiceResult, parseJsonBody, withSupabase } from "@/lib/server/api";
import { confirmDistributionById } from "@/lib/server/repository";
import { distributionPayloadSchema } from "@/lib/validation";
import { requireViewer } from "@/lib/server/auth";
import { guardClaim } from "@/lib/server/guards";

/** The NGO confirms the food it received reached people (meals served). */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return withSupabase(async () => {
    const auth = await requireViewer(["ngo", "admin"]);
    if (!auth.ok) return auth.response;
    const body = await parseJsonBody(request, distributionPayloadSchema);
    if (!body.ok) return body.response;
    const claimId = decodeURIComponent((await params).id);
    // Same ownership rule as confirming receipt: only the NGO on the claim (or an admin).
    const allowed = await guardClaim(auth.viewer, claimId, "received");
    if (allowed) return allowed;
    return fromServiceResult(await confirmDistributionById(claimId, body.data));
  });
}
