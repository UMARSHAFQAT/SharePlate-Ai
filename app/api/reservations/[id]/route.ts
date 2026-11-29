import type { NextRequest } from "next/server";
import { fromServiceResult, parseJsonBody, withSupabase } from "@/lib/server/api";
import { updateReservationStatus } from "@/lib/server/repository";
import { updateReservationPayloadSchema } from "@/lib/validation";
import { requireViewer } from "@/lib/server/auth";
import { guardReservation } from "@/lib/server/guards";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return withSupabase(async () => {
    const auth = await requireViewer(["business", "customer", "admin"]);
    if (!auth.ok) return auth.response;
    const body = await parseJsonBody(request, updateReservationPayloadSchema);
    if (!body.ok) return body.response;
    const { id } = await params;
    const allowed = await guardReservation(auth.viewer, decodeURIComponent(id), body.data.to);
    if (allowed) return allowed;
    return fromServiceResult(await updateReservationStatus(decodeURIComponent(id), body.data.to, body.data.listingId));
  });
}
