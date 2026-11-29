import { apiOk, fromServiceResult, parseJsonBody, withSupabase } from "@/lib/server/api";
import { createNgo, getNgos } from "@/lib/server/repository";
import { createNgoPayloadSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  return withSupabase(async () => apiOk(await getNgos()));
}

export async function POST(request: Request) {
  return withSupabase(async () => {
    const body = await parseJsonBody(request, createNgoPayloadSchema);
    if (!body.ok) return body.response;
    return fromServiceResult(await createNgo(body.data), 201, 400);
  });
}
