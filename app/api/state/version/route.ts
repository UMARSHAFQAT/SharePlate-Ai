import { apiOk, withSupabase } from "@/lib/server/api";
import { getStateVersion } from "@/lib/server/repository";
import { requireViewer } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  return withSupabase(async () => {
    const auth = await requireViewer(undefined, { allowInactive: true });
    if (!auth.ok) return auth.response;
    const revision = await getStateVersion();
    return apiOk({ revision }, 200, { "Cache-Control": "no-store" });
  });
}
