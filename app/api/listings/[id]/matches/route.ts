import type { NextRequest } from "next/server";
import { fromServiceResult, withSupabase } from "@/lib/server/api";
import { getMatchesForListing } from "@/lib/server/repository";

export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return withSupabase(async () => {
    const { id } = await params;
    return fromServiceResult(await getMatchesForListing(decodeURIComponent(id)), 200, 404);
  });
}
