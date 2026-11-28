import type { NextRequest } from "next/server";
import { fromServiceResult, parseJsonBody, withSupabase } from "@/lib/server/api";
import { createListingClaim } from "@/lib/server/repository";
import { claimPayloadSchema } from "@/lib/validation";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return withSupabase(async () => {
    const body = await parseJsonBody(request, claimPayloadSchema);
    if (!body.ok) return body.response;
    const { id } = await params;
    return fromServiceResult(
      await createListingClaim(decodeURIComponent(id), {
        ngoId: body.data.ngoId,
        quantity: body.data.quantity,
        status: "offered",
        score: body.data.score,
        note: body.data.note,
      }),
      201,
      400,
    );
  });
}
