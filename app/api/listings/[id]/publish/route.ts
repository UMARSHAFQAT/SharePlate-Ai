import type { NextRequest } from "next/server";
import { fromServiceResult, withSupabase } from "@/lib/server/api";
import { publishListing } from "@/lib/server/repository";

export async function POST(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return withSupabase(async () => {
    const { id } = await params;
    return fromServiceResult(await publishListing(decodeURIComponent(id)));
  });
}
