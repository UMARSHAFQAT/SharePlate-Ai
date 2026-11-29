import type { NextRequest } from "next/server";
import { aiMatchRequestSchema } from "@/lib/ai-review";
import { apiOk, parseJsonBody } from "@/lib/server/api";
import { aiModel, isAiConfigured, reviewMatchesWithAi } from "@/lib/server/ai-coordinator";
import { requireViewer } from "@/lib/server/auth";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Whether the AI layer is available (used by the UI badge). */
export async function GET() {
  return apiOk({ configured: isAiConfigured(), model: isAiConfigured() ? aiModel() : null });
}

/**
 * AI review of a formula ranking. Works in both demo and Supabase mode: the
 * client sends the candidates it already scored. Always responds 200 so the UI
 * can fall back gracefully; `review` is null when the AI layer was skipped.
 */
export async function POST(request: NextRequest) {
  const auth = await requireViewer(["business", "admin"]);
  if (!auth.ok) return auth.response;
  const body = await parseJsonBody(request, aiMatchRequestSchema);
  if (!body.ok) return body.response;
  const outcome = await reviewMatchesWithAi(body.data);
  return outcome.ok ? apiOk({ review: outcome.review, reason: null }) : apiOk({ review: null, reason: outcome.reason });
}
