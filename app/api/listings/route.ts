import { apiOk, fromServiceResult, parseJsonBody, withSupabase } from "@/lib/server/api";
import { createListing, getListings } from "@/lib/server/repository";
import { createDonationPayloadSchema } from "@/lib/validation";
import { requireViewer } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  return withSupabase(async () => {
    const auth = await requireViewer(undefined, { allowInactive: true });
    if (!auth.ok) return auth.response;
    return apiOk(await getListings());
  });
}

export async function POST(request: Request) {
  return withSupabase(async () => {
    const auth = await requireViewer(["business"]);
    if (!auth.ok) return auth.response;
    const body = await parseJsonBody(request, createDonationPayloadSchema);
    if (!body.ok) return body.response;
    const result = await createListing(body.data);
    return fromServiceResult(result, 201, 400);
  });
}
