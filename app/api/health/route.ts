import { apiOk } from "@/lib/server/api";
import { isDbConfigured, query } from "@/lib/server/db";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isDbConfigured()) {
    return apiOk({ configured: false, connected: false, mode: "demo" as const });
  }
  try {
    const res = await query<{ count: number }>("select count(*)::int as count from public.listings");
    return apiOk({
      configured: true,
      connected: true,
      mode: "supabase" as const,
      listingsCount: res.rows[0]?.count ?? 0,
    });
  } catch (err) {
    return apiOk({
      configured: true,
      connected: false,
      mode: "supabase" as const,
      error: err instanceof Error ? err.message : "Database check failed",
    });
  }
}
