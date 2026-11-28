import { apiOk, withSupabase } from "@/lib/server/api";
import { resetDemoDatabase } from "@/lib/server/repository";

export async function POST() {
  return withSupabase(async () => apiOk(await resetDemoDatabase()));
}
