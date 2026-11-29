import type { NextRequest } from "next/server";
import { fromServiceResult, withSupabase } from "@/lib/server/api";
import { getMatchesForListing } from "@/lib/server/repository";
import { requireViewer } from "@/lib/server/auth";
import { guardListingOwner } from "@/lib/server/guards";

export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return withSupabase(async () => {
    const auth = await requireViewer(["business", "admin"]);
    if (!auth.ok) return auth.response;
    const owner = await guardListingOwner(auth.viewer, decodeURIComponent((await params).id));
    if (owner) return owner;
    const { id } = await params;
    return fromServiceResult(await getMatchesForListing(decodeURIComponent(id)), 200, 404);
  });
}
