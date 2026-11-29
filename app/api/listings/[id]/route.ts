import type { NextRequest } from "next/server";
import { apiError, apiOk, fromServiceResult, parseJsonBody, withSupabase } from "@/lib/server/api";
import { getListingById, updateDraftListing } from "@/lib/server/repository";
import { createDonationPayloadSchema } from "@/lib/validation";
import { requireViewer } from "@/lib/server/auth";
import { guardListingOwner } from "@/lib/server/guards";

export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return withSupabase(async () => {
    const auth = await requireViewer(undefined, { allowInactive: true });
    if (!auth.ok) return auth.response;
    const { id } = await params;
    const listing = await getListingById(decodeURIComponent(id));
    if (!listing) return apiError("This listing could not be found.", 404);
    return apiOk(listing);
  });
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return withSupabase(async () => {
    const auth = await requireViewer(["business", "admin"]);
    if (!auth.ok) return auth.response;
    const owner = await guardListingOwner(auth.viewer, decodeURIComponent((await params).id));
    if (owner) return owner;
    const body = await parseJsonBody(request, createDonationPayloadSchema);
    if (!body.ok) return body.response;
    const { id } = await params;
    return fromServiceResult(await updateDraftListing(decodeURIComponent(id), body.data));
  });
}
