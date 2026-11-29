import { homeFor } from "@/lib/auth";
import { apiError, apiOk, parseJsonBody, withSupabase } from "@/lib/server/api";
import { registerAccount, registerSchema } from "@/lib/server/accounts";
import { getViewerById, startSession } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return withSupabase(async () => {
    const body = await parseJsonBody(request, registerSchema);
    if (!body.ok) return body.response;
    const result = await registerAccount(body.data);
    if (!result.ok) return apiError(result.error, 409);
    await startSession(result.userId);
    const viewer = await getViewerById(result.userId);
    return apiOk({ viewer, redirectTo: viewer ? homeFor(viewer) : "/signin" }, 201);
  });
}
