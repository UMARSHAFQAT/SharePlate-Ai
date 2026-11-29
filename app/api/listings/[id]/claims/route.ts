import type { NextRequest } from "next/server";
import { fromServiceResult, parseJsonBody, withSupabase } from "@/lib/server/api";
import { createListingClaim } from "@/lib/server/repository";
import { claimPayloadSchema } from "@/lib/validation";
import { requireViewer } from "@/lib/server/auth";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return withSupabase(async () => {
    const auth = await requireViewer(["ngo"]);
    if (!auth.ok) return auth.response;
    const body = await parseJsonBody(request, claimPayloadSchema);
    if (!body.ok) return body.response;
    const { id } = await params;
    return fromServiceResult(
      await createListingClaim(decodeURIComponent(id), {
        ngoId: auth.viewer.ngoId!,
        quantity: body.data.quantity,
        status: "accepted",
        note: body.data.note,
      }),
      201,
      400,
    );
  });
}
