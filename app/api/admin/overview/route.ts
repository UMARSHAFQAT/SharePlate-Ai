import { getAdminOverview } from "@/lib/server/admin";
import { apiOk, withSupabase } from "@/lib/server/api";
import { requireViewer } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  return withSupabase(async () => {
    const auth = await requireViewer(["admin"]);
    if (!auth.ok) return auth.response;
    return apiOk(await getAdminOverview(), 200, { "Cache-Control": "no-store" });
  });
}
