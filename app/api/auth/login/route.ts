import { z } from "zod";
import { homeFor } from "@/lib/auth";
import { apiError, apiOk, parseJsonBody, withSupabase } from "@/lib/server/api";
import { startSession, verifyCredentials } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

const schema = z.object({
  email: z.string().trim().min(1, "Enter your email."),
  password: z.string().min(1, "Enter your password."),
});

export async function POST(request: Request) {
  return withSupabase(async () => {
    const body = await parseJsonBody(request, schema);
    if (!body.ok) return body.response;
    const check = await verifyCredentials(body.data.email, body.data.password);
    if (!check.ok) return apiError(check.error, 401);
    await startSession(check.viewer.id);
    return apiOk({ viewer: check.viewer, redirectTo: homeFor(check.viewer) });
  });
}
