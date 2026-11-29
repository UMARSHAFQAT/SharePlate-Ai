import { z } from "zod";
import { setAccountStatus } from "@/lib/server/admin";
import { apiError, apiOk, parseJsonBody, withSupabase } from "@/lib/server/api";
import { requireViewer } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

const schema = z.object({ status: z.enum(["active", "suspended"]) });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return withSupabase(async () => {
    const auth = await requireViewer(["admin"]);
    if (!auth.ok) return auth.response;
    const body = await parseJsonBody(request, schema);
    if (!body.ok) return body.response;
    const { id } = await params;
    const res = await setAccountStatus(id, body.data.status, auth.viewer.id);
    return res.ok ? apiOk({ message: res.message }) : apiError(res.error, res.status ?? 400);
  });
}
