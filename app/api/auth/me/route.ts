import { homeFor } from "@/lib/auth";
import { apiOk, withSupabase } from "@/lib/server/api";
import { getViewer } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  return withSupabase(async () => {
    const viewer = await getViewer();
    return apiOk({ viewer, home: viewer ? homeFor(viewer) : null }, 200, { "Cache-Control": "no-store" });
  });
}
