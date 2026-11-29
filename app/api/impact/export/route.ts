import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { buildImpactReportCsv, impactExportFilename } from "@/lib/export";
import type { ImpactScope } from "@/lib/impact";
import { apiError, withSupabase } from "@/lib/server/api";
import { getFullState } from "@/lib/server/repository";
import { requireViewer } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return withSupabase(async () => {
    const auth = await requireViewer(["business", "admin"]);
    if (!auth.ok) return auth.response;
    const params = request.nextUrl.searchParams;
    const rawScope = params.get("scope") ?? "network";
    if (rawScope !== "network" && rawScope !== "account") {
      return apiError("Invalid scope. Use 'network' or 'account'.", 400);
    }
    const scope: ImpactScope = rawScope;

    const state = await getFullState();
    const rawRate = params.get("rate");
    let commissionRate = state.preferences.business.commissionRate;
    if (rawRate !== null) {
      const parsed = Number(rawRate);
      if (!Number.isFinite(parsed) || parsed < 0 || parsed > 0.5) {
        return apiError("Invalid commission rate. Must be between 0 and 0.5.", 400);
      }
      commissionRate = parsed;
    }

    const now = Date.now();
    const csv = buildImpactReportCsv({
      donations: state.donations,
      ngos: state.ngos,
      profile: state.profile,
      commissionRate,
      scope,
      now,
    });

    const filename = impactExportFilename(scope, now);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  });
}
