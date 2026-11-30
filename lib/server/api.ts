import { NextResponse } from "next/server";
import type { ZodType } from "zod";
import type { ServiceResult } from "@/lib/types";
import { isDbConfigured } from "./db";

export function apiOk<T>(data: T, status = 200, headers?: HeadersInit) {
  return NextResponse.json({ ok: true, data }, { status, headers });
}

export function apiError(error: string, status = 400, code?: string) {
  return NextResponse.json(code ? { ok: false, error, code } : { ok: false, error }, { status });
}

export function fromServiceResult<T>(result: ServiceResult<T>, okStatus = 200, errorStatus = 400) {
  return result.ok ? apiOk(result.data, okStatus) : apiError(result.error, errorStatus);
}

export async function parseJsonBody<T>(request: Request, schema: ZodType<T>): Promise<{ ok: true; data: T } | { ok: false; response: NextResponse }> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return { ok: false, response: apiError("Invalid JSON request body.", 400) };
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, response: apiError(parsed.error.issues[0]?.message ?? "Invalid request payload.", 400) };
  }
  return { ok: true, data: parsed.data };
}

export async function withSupabase(handler: () => Promise<NextResponse>): Promise<NextResponse> {
  if (!isDbConfigured()) {
    return apiError(
      "Database is not configured. Add your Supabase DATABASE_URL connection string to .env.local.",
      503,
      "SUPABASE_NOT_CONFIGURED",
    );
  }
  try {
    return await handler();
  } catch (err) {
    console.error("[api] unexpected error:", err);
    // Never show raw database errors to users in production; keep them in the server log.
    const message =
      process.env.NODE_ENV === "production" ? "Something went wrong on our side. Please try again." : err instanceof Error ? err.message : "Unexpected server error.";
    return apiError(message, 500);
  }
}
