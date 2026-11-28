import type { ServiceResult } from "@/lib/types";

export async function apiRequest<T>(url: string, init?: RequestInit): Promise<ServiceResult<T>> {
  try {
    const res = await fetch(url, {
      ...init,
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
    });
    const json = (await res.json().catch(() => null)) as ServiceResult<T> | null;
    if (!res.ok || !json) {
      return {
        ok: false,
        error: json && !json.ok ? json.error : `Request failed (${res.status}).`,
      };
    }
    return json;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error while contacting server.",
    };
  }
}
