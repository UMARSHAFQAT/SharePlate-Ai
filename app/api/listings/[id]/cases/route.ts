import type { NextRequest } from "next/server";
import { fromServiceResult, parseJsonBody, withSupabase } from "@/lib/server/api";
import { resolveListingCase } from "@/lib/server/repository";
import { resolveCasePayloadSchema } from "@/lib/validation";
import { requireViewer } from "@/lib/server/auth";

/** Admin closes an escalation case (resolved or dismissed) with a note. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return withSupabase(async () => {
    const auth = await requireViewer(["admin"]);
    if (!auth.ok) return auth.response;
    const body = await parseJsonBody(request, resolveCasePayloadSchema);
    if (!body.ok) return body.response;
    const listingId = decodeURIComponent((await params).id);
    return fromServiceResult(await resolveListingCase(listingId, body.data, auth.viewer), 201, 400);
  });
}
