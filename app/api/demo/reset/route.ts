import { apiOk, withSupabase } from "@/lib/server/api";
import { resetDemoDatabase } from "@/lib/server/repository";
import { requireViewer } from "@/lib/server/auth";

export async function POST() {
  return withSupabase(async () => {
    const auth = await requireViewer(["admin"]);
    if (!auth.ok) return auth.response;
    return apiOk(await resetDemoDatabase());
  });
}
