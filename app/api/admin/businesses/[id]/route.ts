import { z } from "zod";
import { moderateBusiness } from "@/lib/server/admin";
import { apiError, apiOk, parseJsonBody, withSupabase } from "@/lib/server/api";
import { requireViewer } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

const schema = z.object({
  action: z.enum(["approve", "reject", "suspend", "restore", "remove"]),
  note: z.string().trim().max(500).optional().default(""),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return withSupabase(async () => {
    const auth = await requireViewer(["admin"]);
    if (!auth.ok) return auth.response;
    const body = await parseJsonBody(request, schema);
    if (!body.ok) return body.response;
    const { id } = await params;
    const res = await moderateBusiness(id, body.data.action, body.data.note);
    return res.ok ? apiOk({ message: res.message }) : apiError(res.error, res.status ?? 400);
  });
}
