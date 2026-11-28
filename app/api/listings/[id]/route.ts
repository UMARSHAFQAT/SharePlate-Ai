import type { NextRequest } from "next/server";
import { apiError, apiOk, withSupabase } from "@/lib/server/api";
import { getListingById } from "@/lib/server/repository";

export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return withSupabase(async () => {
    const { id } = await params;
    const listing = await getListingById(decodeURIComponent(id));
    if (!listing) return apiError("This listing could not be found.", 404);
    return apiOk(listing);
  });
}
