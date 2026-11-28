import { apiOk, withSupabase } from "@/lib/server/api";
import { getNgos } from "@/lib/server/repository";

export const dynamic = "force-dynamic";

export async function GET() {
  return withSupabase(async () => apiOk(await getNgos()));
}
