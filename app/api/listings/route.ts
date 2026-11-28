import { apiOk, fromServiceResult, parseJsonBody, withSupabase } from "@/lib/server/api";
import { createListing, getListings } from "@/lib/server/repository";
import { createDonationPayloadSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  return withSupabase(async () => apiOk(await getListings()));
}

export async function POST(request: Request) {
  return withSupabase(async () => {
    const body = await parseJsonBody(request, createDonationPayloadSchema);
    if (!body.ok) return body.response;
    const result = await createListing(body.data);
    return fromServiceResult(result, 201, 400);
  });
}
