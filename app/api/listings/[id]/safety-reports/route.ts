import type { NextRequest } from "next/server";
import { apiError, fromServiceResult, parseJsonBody, withSupabase } from "@/lib/server/api";
import { createSafetyReport } from "@/lib/server/repository";
import { safetyReportPayloadSchema } from "@/lib/validation";
import { requireViewer } from "@/lib/server/auth";
import { guardListingOwner } from "@/lib/server/guards";
import { query } from "@/lib/server/db";

/**
 * Report a food-safety problem. Allowed for the business that listed the food,
 * an NGO that has (or had) a claim on it, and admins.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return withSupabase(async () => {
    const auth = await requireViewer(["business", "ngo", "admin"]);
    if (!auth.ok) return auth.response;
    const body = await parseJsonBody(request, safetyReportPayloadSchema);
    if (!body.ok) return body.response;
    const listingId = decodeURIComponent((await params).id);
    const viewer = auth.viewer;

    if (viewer.role === "business") {
      const owner = await guardListingOwner(viewer, listingId);
      if (owner) return owner;
    }
    if (viewer.role === "ngo") {
      const res = await query<{ id: string }>("select id from public.donation_claims where listing_id = $1 and ngo_id = $2", [listingId, viewer.ngoId]);
      const own = res.rows.map((r) => r.id);
      if (!own.length) return apiError("Only an NGO that collected this food can report on it.", 403, "FORBIDDEN");
      if (body.data.claimId && !own.includes(body.data.claimId)) return apiError("This delivery belongs to another organization.", 403, "FORBIDDEN");
    }
    return fromServiceResult(await createSafetyReport(listingId, body.data, viewer), 201, 400);
  });
}
