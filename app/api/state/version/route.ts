import { apiOk, withSupabase } from "@/lib/server/api";
import { getStateVersion } from "@/lib/server/repository";

export const dynamic = "force-dynamic";

export async function GET() {
  return withSupabase(async () => {
    const revision = await getStateVersion();
    return apiOk({ revision }, 200, { "Cache-Control": "no-store" });
  });
}
