/**
 * Server-only authentication.
 *
 * - Passwords: bcrypt via pgcrypto, hashed and verified inside Postgres.
 * - Sessions: a random 256-bit token in an HTTP-only cookie; only its SHA-256
 *   hash is stored in `public.sessions`, so a database leak can't be replayed.
 */
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { cache } from "react";
import type { ApprovalStatus, Role, Viewer } from "../auth";
import type { VerificationStatus } from "../types";
import { apiError } from "./api";
import { isDbConfigured, query } from "./db";

export const SESSION_COOKIE = "sp_session";
const SESSION_DAYS = 7;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

interface ViewerRow {
  id: string;
  email: string;
  name: string;
  phone: string;
  role: Role;
  status: "active" | "suspended";
  organization_id: string | null;
  org_name: string | null;
  approval_status: ApprovalStatus | null;
  review_note: string | null;
  ngo_id: string | null;
  ngo_name: string | null;
  verification_status: VerificationStatus | null;
  verification_note: string | null;
  suspended_at: string | null;
}

const VIEWER_SELECT = `
  select u.id, u.email, u.name, u.phone, u.role, u.status, u.organization_id, u.ngo_id,
         o.name as org_name, o.approval_status, o.review_note,
         n.name as ngo_name, n.verification_status, n.verification_note, n.suspended_at
    from public.app_users u
    left join public.organizations o on o.id = u.organization_id
    left join public.ngos n on n.id = u.ngo_id`;

function mapViewer(r: ViewerRow): Viewer {
  return {
    id: r.id,
    email: r.email,
    name: r.name,
    phone: r.phone,
    role: r.role,
    organizationId: r.organization_id ?? undefined,
    organizationName: r.org_name ?? undefined,
    approvalStatus: r.approval_status ?? undefined,
    reviewNote: (r.role === "ngo" ? r.verification_note : r.review_note) || undefined,
    ngoId: r.ngo_id ?? undefined,
    ngoName: r.ngo_name ?? undefined,
    ngoVerification: r.verification_status ?? undefined,
    ngoSuspended: Boolean(r.suspended_at),
  };
}

/** The signed-in account for this request, or null. Cached per request. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  if (!isDbConfigured()) return null;
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const res = await query<ViewerRow>(
    `${VIEWER_SELECT}
       join public.sessions s on s.user_id = u.id
      where s.token_hash = $1 and s.expires_at > now() and u.status = 'active'`,
    [hashToken(token)],
  );
  return res.rows[0] ? mapViewer(res.rows[0]) : null;
});

export async function getViewerById(id: string): Promise<Viewer | null> {
  const res = await query<ViewerRow>(`${VIEWER_SELECT} where u.id = $1`, [id]);
  return res.rows[0] ? mapViewer(res.rows[0]) : null;
}

export type CredentialCheck = { ok: true; viewer: Viewer } | { ok: false; error: string };

export async function verifyCredentials(email: string, password: string): Promise<CredentialCheck> {
  const res = await query<ViewerRow>(
    `${VIEWER_SELECT}
      where lower(u.email) = lower($1) and u.password_hash = crypt($2, u.password_hash)`,
    [email.trim(), password],
  );
  const row = res.rows[0];
  if (!row) return { ok: false, error: "Incorrect email or password." };
  if (row.status === "suspended") return { ok: false, error: "This account has been suspended. Contact the SharePlate team." };
  return { ok: true, viewer: mapViewer(row) };
}

/** Creates a session and sets the cookie on the outgoing response. */
export async function startSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5);
  await query("insert into public.sessions (token_hash, user_id, expires_at) values ($1, $2, $3)", [hashToken(token), userId, expires]);
  await query("update public.app_users set last_login_at = now() where id = $1", [userId]);
  // Opportunistic cleanup of this user's expired sessions.
  await query("delete from public.sessions where user_id = $1 and expires_at <= now()", [userId]);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
  });
}

export async function endSession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await query("delete from public.sessions where token_hash = $1", [hashToken(token)]).catch(() => {});
  store.delete(SESSION_COOKIE);
}

export type Guard = { ok: true; viewer: Viewer } | { ok: false; response: NextResponse };

/**
 * API guard: requires a signed-in account, optionally with one of `roles`.
 * Business accounts must also be approved, and NGO accounts verified, unless
 * `allowInactive` is set (e.g. for reading their own status).
 */
export async function requireViewer(roles?: Role[], options: { allowInactive?: boolean } = {}): Promise<Guard> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, response: apiError("Please sign in to continue.", 401, "UNAUTHENTICATED") };
  if (roles && !roles.includes(viewer.role)) {
    return { ok: false, response: apiError("Your account doesn't have access to this action.", 403, "FORBIDDEN") };
  }
  if (!options.allowInactive) {
    if (viewer.role === "business" && viewer.approvalStatus !== "approved") {
      return { ok: false, response: apiError("Your business is awaiting admin approval.", 403, "NOT_APPROVED") };
    }
    if (viewer.role === "ngo" && (viewer.ngoVerification !== "verified" || viewer.ngoSuspended)) {
      return { ok: false, response: apiError("Your NGO must be verified before it can do this.", 403, "NOT_VERIFIED") };
    }
  }
  return { ok: true, viewer };
}
