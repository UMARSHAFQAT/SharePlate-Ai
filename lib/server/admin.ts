import type { ApprovalStatus, Role } from "@/lib/auth";
import type { QuantityUnit } from "@/lib/types";
import { toMeals } from "@/lib/utils";
import { query, withTransaction } from "./db";

/* ------------------------------------------------------------------ */
/* Types returned to the admin panel                                  */
/* ------------------------------------------------------------------ */

export interface AdminBusiness {
  id: string;
  name: string;
  type: string;
  area: string;
  address: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string | null;
  approvalStatus: ApprovalStatus;
  licenseNumber: string | null;
  reviewNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
  accounts: number;
  listings: number;
  /** Meals' worth of food listed in total. */
  mealsListed: number;
  /** Meals' worth sold (completed customer pickups). */
  mealsSold: number;
  /** Meals reserved but not yet collected. */
  mealsReserved: number;
  /** Meals donated and confirmed received by an NGO. */
  mealsDonated: number;
  revenue: number;
}

export interface AdminNgo {
  id: string;
  name: string;
  type: string;
  area: string;
  address: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  verificationStatus: "verified" | "pending" | "unverified";
  verificationNote: string;
  registrationNumber: string | null;
  suspended: boolean;
  dailyCapacityMeals: number;
  createdAt: string;
  accounts: number;
  rescues: number;
  mealsReceived: number;
  openClaims: number;
  declined: number;
}

export interface AdminAccount {
  id: string;
  email: string;
  name: string;
  role: Role;
  status: "active" | "suspended";
  orgName: string | null;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface AdminRescue {
  id: string;
  listingTitle: string;
  businessName: string;
  ngoName: string;
  status: string;
  quantity: number;
  receivedQuantity: number | null;
  unit: QuantityUnit;
  updatedAt: string;
}

export interface AdminOverview {
  businesses: AdminBusiness[];
  ngos: AdminNgo[];
  accounts: AdminAccount[];
  rescues: AdminRescue[];
  totals: {
    mealsListed: number;
    mealsSold: number;
    mealsDonated: number;
    revenue: number;
    pendingBusinesses: number;
    pendingNgos: number;
    activeListings: number;
  };
}

const iso = (v: Date | string | null) => (v == null ? null : new Date(v).toISOString());

/* ------------------------------------------------------------------ */
/* Overview                                                           */
/* ------------------------------------------------------------------ */

export async function getAdminOverview(): Promise<AdminOverview> {
  const [orgs, ngos, listings, reservations, claims, users] = await Promise.all([
    query<{
      id: string; name: string; type: string; area: string; address: string; contact_name: string; contact_phone: string; contact_email: string | null;
      approval_status: ApprovalStatus; license_number: string | null; review_note: string | null; reviewed_at: Date | null; created_at: Date;
    }>("select id, name, type, area, address, contact_name, contact_phone, contact_email, approval_status, license_number, review_note, reviewed_at, created_at from public.organizations order by created_at desc"),
    query<{
      id: string; name: string; type: string; area: string; address: string; contact_name: string; contact_email: string; contact_phone: string;
      verification_status: AdminNgo["verificationStatus"]; verification_note: string; registration_number: string | null; suspended_at: Date | null;
      daily_capacity_meals: number; created_at: Date;
    }>("select id, name, type, area, address, contact_name, contact_email, contact_phone, verification_status, verification_note, registration_number, suspended_at, daily_capacity_meals, created_at from public.ngos order by created_at desc"),
    query<{ id: string; organization_id: string; title: string; quantity: number; unit: QuantityUnit; draft: boolean; cancelled_at: Date | null; expires_at: Date }>(
      "select id, organization_id, title, quantity, unit, draft, cancelled_at, expires_at from public.listings",
    ),
    query<{ listing_id: string; quantity: number; unit_price: string | number; status: string }>("select listing_id, quantity, unit_price, status from public.reservations"),
    query<{ id: string; listing_id: string; ngo_id: string; quantity: number; received_quantity: number | null; status: string; updated_at: Date }>(
      "select id, listing_id, ngo_id, quantity, received_quantity, status, updated_at from public.donation_claims order by updated_at desc",
    ),
    query<{ id: string; email: string; name: string; role: Role; status: "active" | "suspended"; organization_id: string | null; ngo_id: string | null; last_login_at: Date | null; created_at: Date }>(
      "select id, email, name, role, status, organization_id, ngo_id, last_login_at, created_at from public.app_users order by created_at desc",
    ),
  ]);

  const listingById = new Map(listings.rows.map((l) => [l.id, l]));
  const orgName = new Map(orgs.rows.map((o) => [o.id, o.name]));
  const ngoName = new Map(ngos.rows.map((n) => [n.id, n.name]));
  const now = Date.now();

  const biz = new Map<string, Pick<AdminBusiness, "listings" | "mealsListed" | "mealsSold" | "mealsReserved" | "mealsDonated" | "revenue" | "accounts">>();
  const b = (id: string) => {
    let v = biz.get(id);
    if (!v) biz.set(id, (v = { listings: 0, mealsListed: 0, mealsSold: 0, mealsReserved: 0, mealsDonated: 0, revenue: 0, accounts: 0 }));
    return v;
  };
  const ngoStats = new Map<string, Pick<AdminNgo, "rescues" | "mealsReceived" | "openClaims" | "declined" | "accounts">>();
  const n = (id: string) => {
    let v = ngoStats.get(id);
    if (!v) ngoStats.set(id, (v = { rescues: 0, mealsReceived: 0, openClaims: 0, declined: 0, accounts: 0 }));
    return v;
  };

  let activeListings = 0;
  for (const l of listings.rows) {
    if (l.draft) continue;
    const s = b(l.organization_id);
    s.listings += 1;
    s.mealsListed += toMeals(Number(l.quantity), l.unit);
    if (!l.cancelled_at && new Date(l.expires_at).getTime() > now) activeListings += 1;
  }
  for (const r of reservations.rows) {
    const l = listingById.get(r.listing_id);
    if (!l) continue;
    const s = b(l.organization_id);
    const meals = toMeals(Number(r.quantity), l.unit);
    if (r.status === "completed") {
      s.mealsSold += meals;
      s.revenue += Number(r.quantity) * Number(r.unit_price);
    } else if (r.status === "reserved") s.mealsReserved += meals;
  }
  const rescues: AdminRescue[] = [];
  for (const c of claims.rows) {
    const l = listingById.get(c.listing_id);
    if (!l) continue;
    const s = n(c.ngo_id);
    if (c.status === "received") {
      const meals = toMeals(Number(c.received_quantity ?? c.quantity), l.unit);
      s.rescues += 1;
      s.mealsReceived += meals;
      b(l.organization_id).mealsDonated += meals;
    } else if (c.status === "declined") s.declined += 1;
    else if (c.status !== "released") s.openClaims += 1;
    rescues.push({
      id: c.id,
      listingTitle: l.title,
      businessName: orgName.get(l.organization_id) ?? "—",
      ngoName: ngoName.get(c.ngo_id) ?? "—",
      status: c.status,
      quantity: Number(c.quantity),
      receivedQuantity: c.received_quantity == null ? null : Number(c.received_quantity),
      unit: l.unit,
      updatedAt: iso(c.updated_at)!,
    });
  }
  for (const u of users.rows) {
    if (u.organization_id) b(u.organization_id).accounts += 1;
    if (u.ngo_id) n(u.ngo_id).accounts += 1;
  }

  const businesses: AdminBusiness[] = orgs.rows.map((o) => ({
    id: o.id,
    name: o.name,
    type: o.type,
    area: o.area,
    address: o.address,
    contactName: o.contact_name,
    contactPhone: o.contact_phone,
    contactEmail: o.contact_email,
    approvalStatus: o.approval_status,
    licenseNumber: o.license_number,
    reviewNote: o.review_note,
    reviewedAt: iso(o.reviewed_at),
    createdAt: iso(o.created_at)!,
    ...b(o.id),
  }));
  const ngoList: AdminNgo[] = ngos.rows.map((r) => ({
    id: r.id,
    name: r.name,
    type: r.type,
    area: r.area,
    address: r.address,
    contactName: r.contact_name,
    contactEmail: r.contact_email,
    contactPhone: r.contact_phone,
    verificationStatus: r.verification_status,
    verificationNote: r.verification_note,
    registrationNumber: r.registration_number,
    suspended: Boolean(r.suspended_at),
    dailyCapacityMeals: Number(r.daily_capacity_meals),
    createdAt: iso(r.created_at)!,
    ...n(r.id),
  }));
  const accounts: AdminAccount[] = users.rows.map((u) => ({
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    status: u.status,
    orgName: u.organization_id ? (orgName.get(u.organization_id) ?? null) : u.ngo_id ? (ngoName.get(u.ngo_id) ?? null) : null,
    lastLoginAt: iso(u.last_login_at),
    createdAt: iso(u.created_at)!,
  }));

  return {
    businesses,
    ngos: ngoList,
    accounts,
    rescues,
    totals: {
      mealsListed: businesses.reduce((s, x) => s + x.mealsListed, 0),
      mealsSold: businesses.reduce((s, x) => s + x.mealsSold, 0),
      mealsDonated: businesses.reduce((s, x) => s + x.mealsDonated, 0),
      revenue: businesses.reduce((s, x) => s + x.revenue, 0),
      pendingBusinesses: businesses.filter((x) => x.approvalStatus === "pending").length,
      pendingNgos: ngoList.filter((x) => x.verificationStatus === "pending" && !x.suspended).length,
      activeListings,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Moderation actions                                                 */
/* ------------------------------------------------------------------ */

export type ModerationAction = "approve" | "reject" | "suspend" | "restore" | "remove";
type Result = { ok: true; message: string } | { ok: false; error: string; status?: number };

async function signOutAccounts(column: "organization_id" | "ngo_id", id: string, suspend: boolean) {
  if (!suspend) {
    await query(`update public.app_users set status = 'active' where ${column} = $1`, [id]);
    return;
  }
  await query(`update public.app_users set status = 'suspended' where ${column} = $1`, [id]);
  await query(`delete from public.sessions where user_id in (select id from public.app_users where ${column} = $1)`, [id]);
}

export async function moderateBusiness(id: string, action: ModerationAction, note: string): Promise<Result> {
  const found = await query<{ name: string }>("select name from public.organizations where id = $1", [id]);
  if (!found.rows[0]) return { ok: false, error: "Business not found.", status: 404 };
  const name = found.rows[0].name;

  if (action === "remove") {
    const used = await query<{ n: string }>("select count(*)::text as n from public.listings where organization_id = $1", [id]);
    if (Number(used.rows[0].n) === 0) {
      await withTransaction(async (client) => {
        await client.query("delete from public.app_users where organization_id = $1", [id]);
        await client.query("delete from public.organizations where id = $1", [id]);
      });
      return { ok: true, message: `${name} was removed from SharePlate.` };
    }
    // Keep the history (sales, donations) for accountability, but shut the business out.
    await query("update public.organizations set approval_status = 'rejected', review_note = $2, reviewed_at = now() where id = $1", [id, note || "Removed by admin."]);
    await query("update public.listings set cancelled_at = coalesce(cancelled_at, now()) where organization_id = $1 and expires_at > now()", [id]);
    await signOutAccounts("organization_id", id, true);
    return { ok: true, message: `${name} was removed. Its live listings were withdrawn; past records are kept for reporting.` };
  }

  const status: Record<Exclude<ModerationAction, "remove">, ApprovalStatus> = { approve: "approved", restore: "approved", reject: "rejected", suspend: "suspended" };
  await query("update public.organizations set approval_status = $2, review_note = $3, reviewed_at = now() where id = $1", [id, status[action], note || null]);
  if (action === "suspend" || action === "reject") {
    await query("delete from public.sessions where user_id in (select id from public.app_users where organization_id = $1)", [id]);
  }
  if (action === "restore" || action === "approve") await signOutAccounts("organization_id", id, false);
  const verb = { approve: "approved", restore: "restored", reject: "rejected", suspend: "suspended" }[action];
  return { ok: true, message: `${name} was ${verb}.` };
}

export async function moderateNgo(id: string, action: ModerationAction, note: string): Promise<Result> {
  const found = await query<{ name: string }>("select name from public.ngos where id = $1", [id]);
  if (!found.rows[0]) return { ok: false, error: "NGO not found.", status: 404 };
  const name = found.rows[0].name;

  if (action === "remove") {
    const used = await query<{ n: string }>("select count(*)::text as n from public.donation_claims where ngo_id = $1", [id]);
    if (Number(used.rows[0].n) === 0) {
      await withTransaction(async (client) => {
        await client.query("delete from public.app_users where ngo_id = $1", [id]);
        await client.query("delete from public.ngos where id = $1", [id]);
      });
      return { ok: true, message: `${name} was removed from SharePlate.` };
    }
    await query("update public.ngos set verification_status = 'unverified', verification_note = $2, suspended_at = coalesce(suspended_at, now()) where id = $1", [id, note || "Removed by admin."]);
    await query("update public.donation_claims set status = 'released', updated_at = now() where ngo_id = $1 and status in ('offered', 'accepted')", [id]);
    await signOutAccounts("ngo_id", id, true);
    return { ok: true, message: `${name} was removed. Its open claims went back to the donation pool; past rescues are kept.` };
  }

  if (action === "approve" || action === "restore") {
    await query(
      "update public.ngos set verification_status = 'verified', verified_at = coalesce(verified_at, current_date), verification_note = $2, suspended_at = null where id = $1",
      [id, note || "Registration verified by SharePlate admin."],
    );
    await signOutAccounts("ngo_id", id, false);
    return { ok: true, message: `${name} is ${action === "approve" ? "verified" : "restored"} and can receive donations.` };
  }
  if (action === "reject") {
    await query("update public.ngos set verification_status = 'unverified', verification_note = $2 where id = $1", [id, note || "Registration could not be verified."]);
  } else {
    await query("update public.ngos set suspended_at = now(), verification_note = coalesce(nullif($2, ''), verification_note) where id = $1", [id, note]);
    await query("update public.donation_claims set status = 'released', updated_at = now() where ngo_id = $1 and status in ('offered', 'accepted')", [id]);
  }
  await query("delete from public.sessions where user_id in (select id from public.app_users where ngo_id = $1)", [id]);
  return { ok: true, message: `${name} was ${action === "reject" ? "rejected" : "suspended"}.` };
}

export async function setAccountStatus(id: string, status: "active" | "suspended", actorId: string): Promise<Result> {
  if (id === actorId) return { ok: false, error: "You can't suspend your own account." };
  const res = await query<{ email: string }>("update public.app_users set status = $2 where id = $1 returning email", [id, status]);
  if (!res.rows[0]) return { ok: false, error: "Account not found.", status: 404 };
  if (status === "suspended") await query("delete from public.sessions where user_id = $1", [id]);
  return { ok: true, message: `${res.rows[0].email} is now ${status}.` };
}
