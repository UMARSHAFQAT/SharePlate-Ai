import { apiOk, withSupabase } from "@/lib/server/api";
import { endSession } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

export async function POST() {
  return withSupabase(async () => {
    await endSession();
    return apiOk({ signedOut: true });
  });
}
