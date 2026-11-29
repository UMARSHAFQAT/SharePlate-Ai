import type { NextRequest } from "next/server";
import { apiError, fromServiceResult, withSupabase } from "@/lib/server/api";
import { cancelListing } from "@/lib/server/repository";
import { cancelDonationPayloadSchema } from "@/lib/validation";
import { requireViewer } from "@/lib/server/auth";
import { guardListingOwner } from "@/lib/server/guards";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return withSupabase(async () => {
    const auth = await requireViewer(["business", "admin"]);
    if (!auth.ok) return auth.response;
    const owner = await guardListingOwner(auth.viewer, decodeURIComponent((await params).id));
    if (owner) return owner;
    const { id } = await params;
    let raw: unknown = {};
    const text = await request.text();
    if (text.trim()) {
      try {
        raw = JSON.parse(text);
      } catch {
        return apiError("Invalid JSON request body.", 400);
      }
    }
    const parsed = cancelDonationPayloadSchema.safeParse(raw);
    if (!parsed.success) return apiError(parsed.error.issues[0]?.message ?? "Invalid request payload.", 400);
    return fromServiceResult(await cancelListing(decodeURIComponent(id), parsed.data.reason));
  });
}
