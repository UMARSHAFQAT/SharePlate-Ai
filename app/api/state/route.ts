import { apiOk, withSupabase } from "@/lib/server/api";
import { getFullState } from "@/lib/server/repository";

export const dynamic = "force-dynamic";

export async function GET() {
  return withSupabase(async () => {
    const state = await getFullState();
    return apiOk({ mode: "supabase" as const, ...state }, 200, { "Cache-Control": "no-store" });
  });
}
