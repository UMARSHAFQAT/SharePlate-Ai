import type { NextRequest } from "next/server";
import { fromServiceResult, parseJsonBody, withSupabase } from "@/lib/server/api";
import { reserveListing } from "@/lib/server/repository";
import { reservePayloadSchema } from "@/lib/validation";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return withSupabase(async () => {
    const body = await parseJsonBody(request, reservePayloadSchema);
    if (!body.ok) return body.response;
    const { id } = await params;
    return fromServiceResult(await reserveListing(decodeURIComponent(id), body.data), 201, 400);
  });
}
