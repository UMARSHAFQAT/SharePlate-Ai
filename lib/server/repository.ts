import { MAX_RESERVATION_PER_ORDER, OPEN_CLAIM, PICKUP_HOLD_MINUTES } from "@/lib/constants";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { isExpired, reservationCode } from "@/lib/inventory";
import { ROLE_LABEL, type Viewer } from "@/lib/auth";
import { LAHORE_CENTER, resolveLahoreCoords } from "@/lib/locations";
import { matchableQuantity, rankCandidates } from "@/lib/matching";
import { DEFAULT_PREFERENCES, DEMO_PROFILE, SEED_NGOS, buildSeedDonations } from "@/lib/mock-data";
import type {
  CaseResolution,
  ClaimStatus,
  CreateDonationInput,
  CreateNgoInput,
  DemoProfile,
  Donation,
  DonationClaim,
  DonorType,
  FoodCategory,
  ListingMode,
  MatchResult,
  NGO,
  Preferences,
  QuantityUnit,
  Reservation,
  ReservationStatus,
  SafetyReason,
  ServiceResult,
  StatusEvent,
  StorageRequirement,
  VerificationStatus,
} from "@/lib/types";
import { createId, initials, toMeals } from "@/lib/utils";
import { checkAllocation, checkListingTimes } from "@/lib/validation";
import { getViewer } from "./auth";
import { query, withTransaction } from "./db";

const DEMO_PROFILE_ID = "demo-user";

type TsValue = Date | string | null | undefined;

function toIso(value: TsValue): string | undefined {
  if (!value) return undefined;
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function toDateStr(value: TsValue): string | undefined {
  if (!value) return undefined;
  return value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10);
}

interface OrganizationRow {
  id: string;
  name: string;
  type: DonorType;
  address: string;
  area: string;
  lat: number;
  lng: number;
  contact_name: string;
  contact_phone: string;
  contact_email: string | null;
  owned_by_demo_user: boolean;
}

interface ProfileJoinedRow {
  id: string;
  organization_id: string;
  role: string;
  job_title: string;
  name: string;
  email: string;
  phone: string;
  preferences: Partial<Preferences> | null;
  read_notification_ids: string[] | null;
  org_id: string;
  org_name: string;
  org_type: DonorType;
  org_address: string;
  org_area: string;
  org_lat: number;
  org_lng: number;
}

interface NgoRow {
  id: string;
  name: string;
  initials: string;
  type: NGO["type"];
  area: string;
  address: string;
  lat: number;
  lng: number;
  mission: string;
  accepted_categories: FoodCategory[];
  daily_capacity_meals: number;
  committed_meals: number;
  cold_storage: boolean;
  has_vehicle: boolean;
  response_minutes: number;
  verification_status: VerificationStatus;
  verified_at: TsValue;
  verification_note: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  people_served_weekly: number;
  hours: string;
  accent: string;
}

interface ReservationRow {
  id: string;
  listing_id: string;
  code: string;
  customer_name: string;
  customer_phone: string | null;
  customer_user_id?: string | null;
  quantity: number;
  unit_price: number | string;
  status: ReservationStatus;
  created_at: Date | string;
  updated_at: Date | string;
}

interface ClaimRow {
  id: string;
  listing_id: string;
  ngo_id: string;
  quantity: number;
  status: ClaimStatus;
  received_quantity: number | null;
  match_score: number | null;
  /** Columns added by migration 002 (absent until it runs). */
  pickup_code?: string | null;
  pickup_verified_at?: Date | string | null;
  distributed_meals?: number | null;
  distributed_at?: Date | string | null;
  distribution_note?: string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

interface SafetyReportRow {
  id: string;
  listing_id: string;
  claim_id: string | null;
  reason: SafetyReason;
  details: string;
  reported_by: string;
  reporter_role: string;
  created_at: Date | string;
}

interface CaseResolutionRow {
  listing_id: string;
  case_id: string;
  action: CaseResolution["action"];
  note: string;
  actor: string;
  created_at: Date | string;
}

interface EventRow {
  id: string;
  listing_id: string;
  type: StatusEvent["type"];
  channel: StatusEvent["channel"];
  quantity: number | null;
  note: string;
  actor: string;
  ref_id: string | null;
  created_at: Date | string;
}

interface ListingRow {
  id: string;
  organization_id: string;
  title: string;
  category: FoodCategory;
  description: string;
  mode: ListingMode;
  quantity: number;
  sale_quantity: number;
  donation_quantity: number;
  unit: QuantityUnit;
  original_price: number | string | null;
  discounted_price: number | string | null;
  pickup_deadline: TsValue;
  prepared_at: TsValue;
  expires_at: Date | string;
  storage: StorageRequirement;
  pickup_address: string;
  pickup_area: string;
  pickup_instructions: string | null;
  pickup_lat: number;
  pickup_lng: number;
  donor_name: string;
  donor_type: DonorType;
  donor_contact_name: string;
  donor_contact_phone: string;
  donor_contact_email: string | null;
  photo_url: string | null;
  draft: boolean;
  cancelled_at: TsValue;
  safety_declared_at: TsValue;
  owned_by_current_user: boolean;
  created_at: Date | string;
}

export interface PersistedAppState {
  donations: Donation[];
  ngos: NGO[];
  profile: DemoProfile;
  preferences: Preferences;
  readNotificationIds: string[];
  revision: string;
}

function mapNgo(row: NgoRow): NGO {
  return {
    id: row.id,
    name: row.name,
    initials: row.initials,
    type: row.type,
    area: row.area,
    address: row.address,
    lat: Number(row.lat),
    lng: Number(row.lng),
    mission: row.mission,
    acceptedCategories: row.accepted_categories ?? [],
    dailyCapacityMeals: Number(row.daily_capacity_meals),
    committedMeals: Number(row.committed_meals),
    coldStorage: Boolean(row.cold_storage),
    hasVehicle: Boolean(row.has_vehicle),
    responseMinutes: Number(row.response_minutes),
    verification: {
      status: row.verification_status,
      reviewedOn: toDateStr(row.verified_at),
      note: row.verification_note,
    },
    contact: {
      name: row.contact_name,
      email: row.contact_email,
      phone: row.contact_phone,
    },
    peopleServedWeekly: Number(row.people_served_weekly),
    hours: row.hours,
    accent: row.accent,
  };
}

function groupByListing<T extends { listing_id: string }>(rows: T[]): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    const list = map.get(row.listing_id);
    if (list) list.push(row);
    else map.set(row.listing_id, [row]);
  }
  return map;
}

function mapListing(row: ListingRow, reservations: ReservationRow[], claims: ClaimRow[], events: EventRow[]): Donation {
  const mappedReservations: Reservation[] = reservations.map((r) => ({
    id: r.id,
    code: r.code,
    customerName: r.customer_name,
    customerPhone: r.customer_phone ?? undefined,
    customerUserId: r.customer_user_id ?? undefined,
    quantity: Number(r.quantity),
    unitPrice: Number(r.unit_price),
    status: r.status,
    createdAt: toIso(r.created_at)!,
    updatedAt: toIso(r.updated_at)!,
  }));

  const mappedClaims: DonationClaim[] = claims.map((c) => ({
    id: c.id,
    ngoId: c.ngo_id,
    quantity: Number(c.quantity),
    status: c.status,
    receivedQuantity: c.received_quantity != null ? Number(c.received_quantity) : undefined,
    matchScore: c.match_score != null ? Number(c.match_score) : undefined,
    pickupCode: c.pickup_code ?? undefined,
    pickupVerifiedAt: toIso(c.pickup_verified_at),
    distributedMeals: c.distributed_meals != null ? Number(c.distributed_meals) : undefined,
    distributedAt: toIso(c.distributed_at),
    distributionNote: c.distribution_note ?? undefined,
    createdAt: toIso(c.created_at)!,
    updatedAt: toIso(c.updated_at)!,
  }));

  const history: StatusEvent[] = events.map((e) => ({
    id: e.id,
    type: e.type,
    channel: e.channel,
    at: toIso(e.created_at)!,
    note: e.note,
    actor: e.actor,
    quantity: e.quantity != null ? Number(e.quantity) : undefined,
    refId: e.ref_id ?? undefined,
  }));

  const expiresAt = toIso(row.expires_at)!;

  return {
    id: row.id,
    title: row.title,
    category: row.category,
    description: row.description,
    mode: row.mode,
    quantity: Number(row.quantity),
    saleQuantity: Number(row.sale_quantity),
    donationQuantity: Number(row.donation_quantity),
    unit: row.unit,
    pricing:
      row.mode !== "donate" && row.original_price != null && row.discounted_price != null
        ? {
            originalPrice: Number(row.original_price),
            discountedPrice: Number(row.discounted_price),
            pickupDeadline: toIso(row.pickup_deadline) ?? expiresAt,
          }
        : undefined,
    preparedAt: toIso(row.prepared_at),
    expiresAt,
    storage: row.storage,
    pickup: {
      address: row.pickup_address,
      area: row.pickup_area,
      instructions: row.pickup_instructions ?? undefined,
      lat: Number(row.pickup_lat),
      lng: Number(row.pickup_lng),
    },
    donor: {
      id: row.organization_id,
      name: row.donor_name,
      type: row.donor_type,
      contactName: row.donor_contact_name,
      contactPhone: row.donor_contact_phone,
      contactEmail: row.donor_contact_email ?? undefined,
    },
    image: row.photo_url ?? undefined,
    draft: row.draft ? true : undefined,
    cancelledAt: toIso(row.cancelled_at),
    safetyDeclaredAt: toIso(row.safety_declared_at),
    reservations: mappedReservations,
    claims: mappedClaims,
    createdAt: toIso(row.created_at)!,
    history,
    ownedByCurrentUser: Boolean(row.owned_by_current_user),
  };
}

function mergePreferences(raw: Partial<Preferences> | null | undefined): Preferences {
  return {
    notifications: { ...DEFAULT_PREFERENCES.notifications, ...(raw?.notifications ?? {}) },
    display: { ...DEFAULT_PREFERENCES.display, ...(raw?.display ?? {}) },
    business: { ...DEFAULT_PREFERENCES.business, ...(raw?.business ?? {}) },
  };
}

/** The signed-in viewer, or null outside a request (scripts) or when signed out. */
async function currentViewer(): Promise<Viewer | null> {
  try {
    return await getViewer();
  } catch {
    return null;
  }
}

/** Orders not collected within the hold (or once pickup closes) release their portions back to sale. */
async function releaseStaleHolds() {
  await query(
    `update public.reservations r set status = 'cancelled', updated_at = now()
     from public.listings l
     where r.listing_id = l.id and r.status = 'reserved'
       and (r.created_at < now() - make_interval(mins => $1) or least(coalesce(l.pickup_deadline, l.expires_at), l.expires_at) < now())`,
    [PICKUP_HOLD_MINUTES],
  );
}

async function fetchListings(listingId?: string): Promise<Donation[]> {
  await releaseStaleHolds();
  const viewer = await currentViewer();
  const filter = listingId ? "where listing_id = $1" : "";
  const listFilter = listingId ? "where id = $1" : "";
  const params = listingId ? [listingId] : [];

  const [listingsRes, resRes, claimsRes, eventsRes, hiddenOrgs, reportRows, resolutionRows] = await Promise.all([
    query<ListingRow>(`select * from public.listings ${listFilter} order by created_at desc`, params),
    query<ReservationRow>(`select * from public.reservations ${filter} order by created_at asc`, params),
    query<ClaimRow>(`select * from public.donation_claims ${filter} order by created_at asc`, params),
    query<EventRow>(`select * from public.listing_events ${filter} order by created_at asc`, params),
    // Listings from businesses that are not approved stay hidden from customers and NGOs.
    query<{ id: string }>("select id from public.organizations where approval_status <> 'approved'"),
    // Tables from migration 002: tolerate a database that hasn't been migrated yet.
    optionalRows<SafetyReportRow>(`select * from public.safety_reports ${filter} order by created_at asc`, params),
    optionalRows<CaseResolutionRow>(`select * from public.case_resolutions ${filter} order by created_at asc`, params),
  ]);
  const reportsByListing = groupByListing(reportRows);
  const resolutionsByListing = groupByListing(resolutionRows);
  const hidden = new Set(hiddenOrgs.rows.map((r) => r.id));

  const resByListing = groupByListing(resRes.rows);
  const claimsByListing = groupByListing(claimsRes.rows);
  const eventsByListing = groupByListing(eventsRes.rows);

  const visibleRows = listingsRes.rows.filter(
    (row) => !hidden.has(row.organization_id) || !viewer || viewer.role === "admin" || (viewer.role === "business" && viewer.organizationId === row.organization_id),
  );

  return visibleRows.map((row) => {
    const listing = mapListing(row, resByListing.get(row.id) ?? [], claimsByListing.get(row.id) ?? [], eventsByListing.get(row.id) ?? []);
    // With accounts, "your listing" means listings of the signed-in business.
    if (viewer) listing.ownedByCurrentUser = viewer.role === "business" && row.organization_id === viewer.organizationId;
    listing.safetyReports = (reportsByListing.get(row.id) ?? []).map((r) => ({
      id: r.id,
      claimId: r.claim_id ?? undefined,
      reason: r.reason,
      details: r.details,
      reportedBy: r.reported_by,
      reporterRole: r.reporter_role,
      createdAt: toIso(r.created_at)!,
    }));
    listing.caseResolutions = (resolutionsByListing.get(row.id) ?? []).map((r) => ({
      caseId: r.case_id,
      action: r.action,
      note: r.note,
      actor: r.actor,
      at: toIso(r.created_at)!,
    }));
    // The handover code proves the NGO met the business: only the business and admins may see it.
    const seesCodes = !viewer || viewer.role === "admin" || (viewer.role === "business" && row.organization_id === viewer.organizationId);
    if (!seesCodes) listing.claims = listing.claims.map((c) => ({ ...c, pickupCode: undefined }));
    // Customers and NGOs never see other people's contact details.
    if (viewer && (viewer.role === "customer" || viewer.role === "ngo")) {
      listing.reservations = listing.reservations.map((r) =>
        r.customerUserId === viewer.id ? r : { ...r, customerName: "Customer", customerPhone: undefined, customerUserId: undefined, code: "••••" },
      );
    }
    return listing;
  });
}

/** Reads a table that may not exist yet (migration not applied): returns no rows instead of failing. */
async function optionalRows<T extends import("pg").QueryResultRow>(text: string, params: unknown[]): Promise<T[]> {
  try {
    return (await query<T>(text, params)).rows;
  } catch (err) {
    if ((err as { code?: string }).code === "42P01") return []; // undefined_table
    throw err;
  }
}

export async function getListings(): Promise<Donation[]> {
  return fetchListings();
}

export async function getListingById(id: string): Promise<Donation | null> {
  const rows = await fetchListings(id);
  return rows[0] ?? null;
}

export async function getNgos(): Promise<NGO[]> {
  const res = await query<NgoRow>("select * from public.ngos order by name asc");
  return res.rows.map(mapNgo);
}

const NGO_ACCENTS = ["#16845B", "#123D32", "#7A4B17", "#5E8FA3", "#B59466", "#E9A23B", "#D95C52"];

export async function createNgo(input: CreateNgoInput): Promise<ServiceResult<NGO>> {
  const { profile } = await getProfileState();
  const org = profile.organization;
  const slug = input.name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 20);
  const id = `ngo-${slug || "partner"}-${Math.random().toString(36).slice(2, 6)}`;

  let hash = 0;
  for (let i = 0; i < input.name.length; i++) hash = (hash * 31 + input.name.charCodeAt(i)) | 0;
  const coords = resolveLahoreCoords(input.area, input.address, org);

  const verificationStatus: VerificationStatus = input.verificationStatus ?? "pending";
  const verifiedAt = verificationStatus === "verified" ? new Date().toISOString().slice(0, 10) : null;
  const verificationNote =
    verificationStatus === "verified"
      ? "Verified in directory."
      : verificationStatus === "pending"
        ? "Added via directory — review pending."
        : "Not yet reviewed.";
  const accent = NGO_ACCENTS[Math.abs(hash) % NGO_ACCENTS.length];
  const ngoInitials = initials(input.name) || "NG";

  const res = await query<NgoRow>(
    `insert into public.ngos (
      id, name, initials, type, area, address, lat, lng, mission, accepted_categories,
      daily_capacity_meals, committed_meals, cold_storage, has_vehicle, response_minutes,
      verification_status, verified_at, verification_note,
      contact_name, contact_email, contact_phone, people_served_weekly, hours, accent
    ) values (
      $1,$2,$3,$4,$5,$6,$7,$8,$9,$10::text[],
      $11,0,$12,$13,$14,
      $15,$16,$17,
      $18,$19,$20,$21,$22,$23
    ) returning *`,
    [
      id,
      input.name.trim(),
      ngoInitials,
      input.type,
      input.area.trim(),
      input.address.trim(),
      coords.lat,
      coords.lng,
      input.mission.trim(),
      input.acceptedCategories,
      input.dailyCapacityMeals,
      input.coldStorage,
      input.hasVehicle,
      input.responseMinutes,
      verificationStatus,
      verifiedAt,
      verificationNote,
      input.contactName.trim(),
      input.contactEmail.trim(),
      input.contactPhone.trim(),
      input.peopleServedWeekly,
      input.hours.trim(),
      accent,
    ],
  );

  const row = res.rows[0];
  return row ? { ok: true, data: mapNgo(row) } : { ok: false, error: "Could not create organization." };
}

/** Profile shown to NGO, customer and admin accounts (they have no business profile row). */
async function accountProfileState(v: Viewer) {
  let org: DemoProfile["organization"] = {
    id: v.ngoId ?? "shareplate",
    name: v.ngoName ?? (v.role === "admin" ? "SharePlate AI" : v.name),
    type: "restaurant",
    address: "",
    area: "Lahore",
    lat: LAHORE_CENTER.lat,
    lng: LAHORE_CENTER.lng,
  };
  if (v.ngoId) {
    const r = await query<{ address: string; area: string; lat: number; lng: number }>("select address, area, lat, lng from public.ngos where id = $1", [v.ngoId]);
    if (r.rows[0]) org = { ...org, address: r.rows[0].address, area: r.rows[0].area, lat: Number(r.rows[0].lat), lng: Number(r.rows[0].lng) };
  }
  return {
    profileId: null as string | null,
    profile: { name: v.name, role: ROLE_LABEL[v.role], email: v.email, phone: v.phone, organization: org } satisfies DemoProfile,
    preferences: mergePreferences(null),
    readNotificationIds: [] as string[],
  };
}

export async function getProfileState() {
  const viewer = await currentViewer();
  if (viewer && viewer.role !== "business") return accountProfileState(viewer);
  const res = await query<ProfileJoinedRow>(
    `select p.id, p.organization_id, p.role, p.job_title, p.name, p.email, p.phone, p.preferences, p.read_notification_ids,
            o.id as org_id, o.name as org_name, o.type as org_type, o.address as org_address, o.area as org_area, o.lat as org_lat, o.lng as org_lng
       from public.profiles p
       join public.organizations o on o.id = p.organization_id
      where ${viewer?.organizationId ? "p.organization_id = $1 order by (lower(p.email) = lower($2)) desc limit 1" : "p.id = $1"}`,
    viewer?.organizationId ? [viewer.organizationId, viewer.email] : [DEMO_PROFILE_ID],
  );
  const row = res.rows[0];
  if (!row) {
    throw new Error("Database has no tables or seed data yet. Run `npm run db:setup` first.");
  }
  return {
    profileId: row.id as string | null,
    profile: {
      name: row.name,
      role: row.job_title,
      email: row.email,
      phone: row.phone,
      organization: {
        id: row.org_id,
        name: row.org_name,
        type: row.org_type,
        address: row.org_address,
        area: row.org_area,
        lat: Number(row.org_lat),
        lng: Number(row.org_lng),
      },
    } satisfies DemoProfile,
    preferences: mergePreferences(row.preferences),
    readNotificationIds: row.read_notification_ids ?? [],
  };
}

export async function getStateVersion(): Promise<string> {
  const res = await query<{ version: string }>(`
    select md5(concat_ws('|',
      coalesce((select count(*)::text || ':' || coalesce(max(created_at)::text, '') from public.listings), ''),
      coalesce((select string_agg(
        concat_ws(':', id, title, description, category, mode, quantity::text, sale_quantity::text, donation_quantity::text,
          coalesce(original_price::text, ''), coalesce(discounted_price::text, ''), coalesce(pickup_deadline::text, ''),
          coalesce(prepared_at::text, ''), expires_at::text, storage, pickup_address, pickup_area,
          coalesce(pickup_instructions, ''), donor_contact_name, donor_contact_phone, coalesce(donor_contact_email, ''),
          coalesce(photo_url, ''), draft::text, coalesce(cancelled_at::text, ''), coalesce(safety_declared_at::text, '')),
        ',' order by id
      ) from public.listings), ''),
      coalesce((select count(*)::text || ':' || coalesce(max(created_at)::text, '') from public.ngos), ''),
      coalesce((select count(*)::text || ':' || coalesce(max(updated_at)::text, '') from public.donation_claims), ''),
      coalesce((select count(*)::text || ':' || coalesce(max(updated_at)::text, '') from public.reservations), ''),
      coalesce((select count(*)::text || ':' || coalesce(max(created_at)::text, '') from public.listing_events), ''),
      coalesce((select string_agg(
        concat_ws(':', id, updated_at::text, coalesce(array_length(read_notification_ids, 1)::text, '0'), preferences::text),
        ',' order by id
      ) from public.profiles), ''),
      coalesce((select string_agg(concat_ws(':', id, name, type, area, address), ',' order by id) from public.organizations), '')
    )) as version
  `);
  return res.rows[0]?.version ?? "0";
}

export async function getFullState(): Promise<PersistedAppState> {
  const [donations, ngos, profileBundle, revision] = await Promise.all([
    getListings(),
    getNgos(),
    getProfileState(),
    getStateVersion(),
  ]);
  return {
    donations,
    ngos,
    profile: profileBundle.profile,
    preferences: profileBundle.preferences,
    readNotificationIds: profileBundle.readNotificationIds,
    revision,
  };
}

export async function createListing(input: CreateDonationInput): Promise<ServiceResult<Donation>> {
  const problem = checkAllocation(input) ?? checkListingTimes(input);
  if (problem) return { ok: false, error: problem };
  if (input.donationQuantity > 0 && !input.safetyDeclared && !input.draft) {
    return { ok: false, error: "Confirm the food handling and safety declaration before donating." };
  }

  const { profile } = await getProfileState();
  const org = profile.organization;
  const nowIso = new Date().toISOString();
  const actor = input.contactName.trim();

  const nextId = await withTransaction(async (client) => {
    const idRes = await client.query<{ id: string }>("select public.next_listing_id() as id");
    const id = idRes.rows[0]?.id;
    if (!id) throw new Error("Could not generate listing ID.");

    const sameAddress = input.address.trim().toLowerCase() === org.address.toLowerCase() && input.area.trim().toLowerCase() === org.area.toLowerCase();
    const coords = sameAddress ? { lat: org.lat, lng: org.lng } : resolveLahoreCoords(input.area, input.address, org);

    await client.query(
      `insert into public.listings (
        id, organization_id, title, category, description, mode,
        quantity, sale_quantity, donation_quantity, unit,
        original_price, discounted_price, pickup_deadline,
        prepared_at, expires_at, storage,
        pickup_address, pickup_area, pickup_instructions, pickup_lat, pickup_lng,
        donor_name, donor_type, donor_contact_name, donor_contact_phone, donor_contact_email,
        photo_url, draft, safety_declared_at, owned_by_current_user, created_at
      ) values (
        $1, $2, $3, $4, $5, $6,
        $7, $8, $9, $10,
        $11, $12, $13,
        $14, $15, $16,
        $17, $18, $19, $20, $21,
        $22, $23, $24, $25, $26,
        $27, $28, $29, true, $30
      )`,
      [
        id,
        org.id,
        input.title.trim(),
        input.category,
        input.description.trim(),
        input.mode,
        input.quantity,
        input.saleQuantity,
        input.donationQuantity,
        input.unit,
        input.mode !== "donate" ? input.originalPrice ?? null : null,
        input.mode !== "donate" ? input.discountedPrice ?? null : null,
        input.mode !== "donate" ? input.pickupDeadline ?? input.expiresAt : null,
        input.preparedAt || null,
        input.expiresAt,
        input.storage,
        input.address.trim(),
        input.area.trim() || org.area,
        input.instructions?.trim() || null,
        coords.lat,
        coords.lng,
        org.name,
        org.type,
        actor,
        input.contactPhone.trim(),
        input.contactEmail?.trim() || null,
        input.image ?? null,
        Boolean(input.draft),
        input.safetyDeclared ? nowIso : null,
        nowIso,
      ],
    );

    await client.query(
      `insert into public.listing_events (id, listing_id, type, channel, quantity, note, actor, created_at)
       values ($1, $2, $3, 'batch', $4, $5, $6, $7)`,
      [
        createId("ev"),
        id,
        input.draft ? "draft_saved" : "listed",
        input.draft ? null : input.quantity,
        input.draft ? "Saved as draft" : `Listed by ${org.name}`,
        actor,
        nowIso,
      ],
    );

    return id;
  });

  const created = await getListingById(nextId);
  return created ? { ok: true, data: created } : { ok: false, error: "Created listing could not be loaded." };
}

export async function publishListing(id: string): Promise<ServiceResult<Donation>> {
  const existing = await getListingById(id);
  if (!existing) return { ok: false, error: "This listing could not be found." };
  if (!existing.draft) return { ok: false, error: "This listing is already published." };
  if (isExpired(existing)) return { ok: false, error: "This draft has passed its safe collection time. Create a new listing instead." };
  if (existing.donationQuantity > 0 && !existing.safetyDeclaredAt) {
    return { ok: false, error: "Edit the draft and confirm the food handling and safety declaration before publishing a donation." };
  }

  const problem = checkAllocation({
    ...existing,
    originalPrice: existing.pricing?.originalPrice,
    discountedPrice: existing.pricing?.discountedPrice,
  });
  if (problem) return { ok: false, error: problem };

  const { profile } = await getProfileState();
  const nowIso = new Date().toISOString();

  await withTransaction(async (client) => {
    await client.query(
      `update public.listings
          set draft = false,
              safety_declared_at = coalesce(safety_declared_at, $2)
        where id = $1`,
      [id, existing.donationQuantity > 0 ? nowIso : null],
    );
    await client.query(
      `insert into public.listing_events (id, listing_id, type, channel, quantity, note, actor, created_at)
       values ($1, $2, 'published', 'batch', $3, 'Draft published', $4, $5)`,
      [createId("ev"), id, existing.quantity, profile.name, nowIso],
    );
  });

  const updated = await getListingById(id);
  return updated ? { ok: true, data: updated } : { ok: false, error: "Published listing could not be loaded." };
}

export async function updateDraftListing(id: string, input: CreateDonationInput): Promise<ServiceResult<Donation>> {
  const existing = await getListingById(id);
  if (!existing) return { ok: false, error: "This listing could not be found." };
  if (existing.cancelledAt) return { ok: false, error: "Cancelled listings cannot be edited." };
  if (!existing.draft) return { ok: false, error: "Only draft listings can be edited." };

  const problem = checkAllocation(input) ?? checkListingTimes(input);
  if (problem) return { ok: false, error: problem };
  if (input.donationQuantity > 0 && !input.safetyDeclared && !input.draft) {
    return { ok: false, error: "Confirm the food handling and safety declaration before publishing." };
  }

  const { profile } = await getProfileState();
  const org = profile.organization;
  const nowIso = new Date().toISOString();
  const actor = input.contactName.trim();
  const sameAddress = input.address.trim().toLowerCase() === org.address.toLowerCase() && input.area.trim().toLowerCase() === org.area.toLowerCase();
  const coords = sameAddress ? { lat: org.lat, lng: org.lng } : resolveLahoreCoords(input.area, input.address, org);
  const publishing = !input.draft;

  await withTransaction(async (client) => {
    await client.query(
      `update public.listings
          set title = $2,
              category = $3,
              description = $4,
              mode = $5,
              quantity = $6,
              sale_quantity = $7,
              donation_quantity = $8,
              unit = $9,
              original_price = $10,
              discounted_price = $11,
              pickup_deadline = $12,
              prepared_at = $13,
              expires_at = $14,
              storage = $15,
              pickup_address = $16,
              pickup_area = $17,
              pickup_instructions = $18,
              pickup_lat = $19,
              pickup_lng = $20,
              donor_contact_name = $21,
              donor_contact_phone = $22,
              donor_contact_email = $23,
              photo_url = $24,
              draft = $25,
              safety_declared_at = $26
        where id = $1`,
      [
        id,
        input.title.trim(),
        input.category,
        input.description.trim(),
        input.mode,
        input.quantity,
        input.saleQuantity,
        input.donationQuantity,
        input.unit,
        input.mode !== "donate" ? input.originalPrice ?? null : null,
        input.mode !== "donate" ? input.discountedPrice ?? null : null,
        input.mode !== "donate" ? input.pickupDeadline ?? input.expiresAt : null,
        input.preparedAt || null,
        input.expiresAt,
        input.storage,
        input.address.trim(),
        input.area.trim() || org.area,
        input.instructions?.trim() || null,
        coords.lat,
        coords.lng,
        actor,
        input.contactPhone.trim(),
        input.contactEmail?.trim() || null,
        input.image ?? null,
        Boolean(input.draft),
        input.safetyDeclared ? existing.safetyDeclaredAt ?? nowIso : null,
      ],
    );

    await client.query(
      `insert into public.listing_events (id, listing_id, type, channel, quantity, note, actor, created_at)
       values ($1, $2, $3, 'batch', $4, $5, $6, $7)`,
      [
        createId("ev"),
        id,
        publishing ? "published" : "draft_saved",
        publishing ? input.quantity : null,
        publishing ? "Draft updated and published" : "Draft updated",
        actor,
        nowIso,
      ],
    );
  });

  const updated = await getListingById(id);
  return updated ? { ok: true, data: updated } : { ok: false, error: "Updated draft could not be loaded." };
}

type RpcResponse = { ok?: boolean; error?: string; reservation_id?: string; claim_id?: string };

async function callRpc(sql: string, params: unknown[]): Promise<RpcResponse> {
  const res = await query<{ result: RpcResponse }>(sql, params);
  return res.rows[0]?.result ?? { ok: false, error: "Empty database RPC response." };
}

export async function cancelListing(id: string, reason?: string): Promise<ServiceResult<Donation>> {
  const { profile } = await getProfileState();
  const res = await callRpc("select public.sp_cancel_listing($1, $2, $3) as result", [id, reason ?? null, profile.name]);
  if (!res.ok) return { ok: false, error: res.error ?? "Could not cancel listing." };

  const updated = await getListingById(id);
  return updated ? { ok: true, data: updated } : { ok: false, error: "Listing could not be loaded." };
}

export async function reserveListing(
  id: string,
  input: { customerName: string; customerPhone?: string; quantity: number; customerUserId?: string },
): Promise<ServiceResult<{ donation: Donation; reservation: Reservation }>> {
  const existing = await getListingById(id);
  if (!existing) return { ok: false, error: "This listing could not be found." };

  const reservationId = createId("rs");
  const code = reservationCode(Date.now() + existing.reservations.length * 7919);
  const res = await callRpc("select public.sp_reserve_sale($1, $2, $3, $4, $5, $6, $7) as result", [
    id,
    reservationId,
    code,
    input.customerName,
    input.customerPhone ?? null,
    input.quantity,
    MAX_RESERVATION_PER_ORDER,
  ]);
  if (!res.ok) return { ok: false, error: res.error ?? "Could not reserve portions." };
  if (input.customerUserId) {
    await query("update public.reservations set customer_user_id = $2 where id = $1", [reservationId, input.customerUserId]);
  }

  const updated = await getListingById(id);
  const reservation = updated?.reservations.find((r) => r.id === reservationId);
  if (!updated || !reservation) return { ok: false, error: "Reservation saved but could not be reloaded." };
  return { ok: true, data: { donation: updated, reservation } };
}

export async function updateReservationStatus(
  reservationId: string,
  to: "completed" | "cancelled",
  listingId?: string,
): Promise<ServiceResult<Donation>> {
  let targetListingId = listingId;
  if (!targetListingId) {
    const found = await query<{ listing_id: string }>("select listing_id from public.reservations where id = $1", [reservationId]);
    targetListingId = found.rows[0]?.listing_id;
  }
  if (!targetListingId) return { ok: false, error: "This reservation could not be found." };

  const { profile } = await getProfileState();
  const res = await callRpc("select public.sp_update_reservation_status($1, $2, $3, $4) as result", [
    targetListingId,
    reservationId,
    to,
    profile.name,
  ]);
  if (!res.ok) return { ok: false, error: res.error ?? "Could not update reservation." };

  const updated = await getListingById(targetListingId);
  return updated ? { ok: true, data: updated } : { ok: false, error: "Listing could not be loaded." };
}

export async function createListingClaim(
  id: string,
  params: { ngoId: string; quantity: number; status: "offered" | "accepted"; score?: number; note?: string },
): Promise<ServiceResult<Donation>> {
  const { profile } = await getProfileState();
  const claimId = createId("cl");
  const res = await callRpc("select public.sp_create_claim($1, $2, $3, $4, $5, $6, $7, $8) as result", [
    id,
    claimId,
    params.ngoId,
    params.quantity,
    params.status,
    params.score ?? null,
    params.note ?? null,
    profile.name,
  ]);
  if (!res.ok) return { ok: false, error: res.error ?? "Could not create claim." };

  const updated = await getListingById(id);
  return updated ? { ok: true, data: updated } : { ok: false, error: "Listing could not be loaded." };
}

export async function updateClaimStatusById(
  claimId: string,
  to: ClaimStatus,
  receivedQuantity?: number,
  listingId?: string,
): Promise<ServiceResult<Donation>> {
  let targetListingId = listingId;
  if (!targetListingId) {
    const found = await query<{ listing_id: string }>("select listing_id from public.donation_claims where id = $1", [claimId]);
    targetListingId = found.rows[0]?.listing_id;
  }
  if (!targetListingId) return { ok: false, error: "This claim could not be found." };

  const { profile } = await getProfileState();
  const res = await callRpc("select public.sp_update_claim_status($1, $2, $3, $4, $5) as result", [
    targetListingId,
    claimId,
    to,
    receivedQuantity ?? null,
    profile.name,
  ]);
  if (!res.ok) return { ok: false, error: res.error ?? "Could not update claim." };

  const updated = await getListingById(targetListingId);
  return updated ? { ok: true, data: updated } : { ok: false, error: "Listing could not be loaded." };
}

export async function getMatchesForListing(donationId: string): Promise<ServiceResult<MatchResult>> {
  const [donations, ngos] = await Promise.all([getListings(), getNgos()]);
  const donation = donations.find((d) => d.id === donationId);
  if (!donation) return { ok: false, error: "Listing not found." };
  const quantity = matchableQuantity(donation);
  if (quantity <= 0) return { ok: false, error: "This batch has no open donation quantity to match." };

  const activeLoad: Record<string, number> = {};
  for (const d of donations) {
    if (d.id === donationId) continue;
    for (const c of d.claims) {
      if (OPEN_CLAIM.includes(c.status)) activeLoad[c.ngoId] = (activeLoad[c.ngoId] ?? 0) + toMeals(c.quantity, d.unit);
    }
  }
  const declinedIds = donation.claims.filter((c) => c.status === "declined").map((c) => c.ngoId);
  const busy = donation.claims.filter((c) => OPEN_CLAIM.includes(c.status)).map((c) => c.ngoId);

  return {
    ok: true,
    data: {
      donationId,
      quantity,
      candidates: rankCandidates(
        donation,
        ngos.filter((n) => !busy.includes(n.id)),
        { activeLoad, quantity, declinedNgoIds: declinedIds },
      ),
      computedAt: new Date().toISOString(),
      engine: "local-demo-scoring",
    },
  };
}

export async function patchProfileState(patch: {
  profile?: {
    name?: string;
    role?: string;
    email?: string;
    phone?: string;
    organization?: Partial<DemoProfile["organization"]>;
  };
  preferences?: {
    notifications?: Record<string, boolean>;
    display?: Record<string, boolean>;
    business?: { commissionRate: number };
  };
  readNotificationIds?: string[];
}) {
  const current = await getProfileState();
  if (!current.profileId) return current;

  const nextPrefs: Preferences = {
    notifications: { ...current.preferences.notifications, ...(patch.preferences?.notifications ?? {}) },
    display: { ...current.preferences.display, ...(patch.preferences?.display ?? {}) },
    business: {
      commissionRate:
        patch.preferences?.business?.commissionRate !== undefined
          ? Math.min(0.5, Math.max(0, patch.preferences.business.commissionRate))
          : current.preferences.business.commissionRate,
    },
  };

  const nextReadIds = patch.readNotificationIds
    ? Array.from(new Set([...current.readNotificationIds, ...patch.readNotificationIds])).slice(-200)
    : current.readNotificationIds;

  await withTransaction(async (client) => {
    const orgPatch = patch.profile?.organization;
    if (orgPatch) {
      const nextArea = orgPatch.area ?? current.profile.organization.area;
      const nextAddress = orgPatch.address ?? current.profile.organization.address;
      const coords =
        orgPatch.area !== undefined || orgPatch.address !== undefined
          ? resolveLahoreCoords(nextArea, nextAddress, current.profile.organization)
          : { lat: current.profile.organization.lat, lng: current.profile.organization.lng };
      await client.query(
        `update public.organizations
            set name = coalesce($2, name),
                type = coalesce($3, type),
                address = coalesce($4, address),
                area = coalesce($5, area),
                lat = $6,
                lng = $7
          where id = $1`,
        [
          current.profile.organization.id,
          orgPatch.name ?? null,
          orgPatch.type ?? null,
          orgPatch.address ?? null,
          orgPatch.area ?? null,
          coords.lat,
          coords.lng,
        ],
      );
    }

    await client.query(
      `update public.profiles
          set name = coalesce($2, name),
              job_title = coalesce($3, job_title),
              email = coalesce($4, email),
              phone = coalesce($5, phone),
              preferences = $6::jsonb,
              read_notification_ids = $7::text[],
              updated_at = now()
        where id = $1`,
      [
        current.profileId,
        patch.profile?.name ?? null,
        patch.profile?.role ?? null,
        patch.profile?.email ?? null,
        patch.profile?.phone ?? null,
        JSON.stringify(nextPrefs),
        nextReadIds,
      ],
    );
  });

  return getProfileState();
}

export async function resetDemoDatabase(): Promise<PersistedAppState> {
  let onSeeded: (() => Promise<void>) | undefined;
  const seedDonations = buildSeedDonations(Date.now());

  const orgMap = new Map<string, OrganizationRow>();
  const ownOrg = DEMO_PROFILE.organization;
  orgMap.set(ownOrg.id, {
    id: ownOrg.id,
    name: ownOrg.name,
    type: ownOrg.type,
    address: ownOrg.address,
    area: ownOrg.area,
    lat: ownOrg.lat,
    lng: ownOrg.lng,
    contact_name: DEMO_PROFILE.name,
    contact_phone: DEMO_PROFILE.phone,
    contact_email: DEMO_PROFILE.email,
    owned_by_demo_user: true,
  });
  for (const d of seedDonations) {
    if (!orgMap.has(d.donor.id)) {
      orgMap.set(d.donor.id, {
        id: d.donor.id,
        name: d.donor.name,
        type: d.donor.type,
        address: d.pickup.address,
        area: d.pickup.area,
        lat: d.pickup.lat,
        lng: d.pickup.lng,
        contact_name: d.donor.contactName,
        contact_phone: d.donor.contactPhone,
        contact_email: d.donor.contactEmail ?? null,
        owned_by_demo_user: d.ownedByCurrentUser,
      });
    }
  }

  await withTransaction(async (client) => {
    // TRUNCATE ... CASCADE also empties app_users and sessions (they reference
    // organizations/ngos), so keep a copy and put the accounts back afterwards.
    const savedUsers = await client.query("select coalesce(json_agg(u), '[]'::json) as rows from public.app_users u");
    const savedSessions = await client.query("select coalesce(json_agg(s), '[]'::json) as rows from public.sessions s");
    await client.query(
      "truncate table public.listing_events, public.donation_claims, public.reservations, public.listings, public.profiles, public.ngos, public.organizations restart identity cascade",
    );
    onSeeded = async () => {
      await client.query(
        `insert into public.app_users
         select r.* from json_populate_recordset(null::public.app_users, $1::json) r
         where (r.organization_id is null or exists (select 1 from public.organizations o where o.id = r.organization_id))
           and (r.ngo_id is null or exists (select 1 from public.ngos n where n.id = r.ngo_id))
         on conflict do nothing`,
        [JSON.stringify(savedUsers.rows[0].rows)],
      );
      await client.query(
        `insert into public.sessions
         select r.* from json_populate_recordset(null::public.sessions, $1::json) r
         where exists (select 1 from public.app_users u where u.id = r.user_id)
         on conflict do nothing`,
        [JSON.stringify(savedSessions.rows[0].rows)],
      );
      // Re-apply every idempotent migration: restores sample accounts, their profiles, approval columns and the extra demo data.
      const dir = path.join(process.cwd(), "supabase", "migrations");
      for (const file of (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort()) {
        await client.query(await readFile(path.join(dir, file), "utf8"));
      }
      // Keep new listing numbers clear of every seeded id.
      await client.query("select setval('public.listing_id_seq', greatest(1200, (select coalesce(max(nullif(regexp_replace(id, '[^0-9]', '', 'g'), '')::int), 0) + 1 from public.listings)), false)");
    };
    await client.query("select setval('public.listing_id_seq', 1200, false)");

    for (const org of orgMap.values()) {
      await client.query(
        `insert into public.organizations (id, name, type, address, area, lat, lng, contact_name, contact_phone, contact_email, owned_by_demo_user)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [org.id, org.name, org.type, org.address, org.area, org.lat, org.lng, org.contact_name, org.contact_phone, org.contact_email, org.owned_by_demo_user],
      );
    }

    await client.query(
      `insert into public.profiles (id, organization_id, role, job_title, name, email, phone, preferences, read_notification_ids)
       values ($1,$2,'business',$3,$4,$5,$6,$7::jsonb,$8::text[])`,
      [DEMO_PROFILE_ID, ownOrg.id, DEMO_PROFILE.role, DEMO_PROFILE.name, DEMO_PROFILE.email, DEMO_PROFILE.phone, JSON.stringify(DEFAULT_PREFERENCES), []],
    );

    for (const n of SEED_NGOS) {
      await client.query(
        `insert into public.ngos (
          id, name, initials, type, area, address, lat, lng, mission, accepted_categories,
          daily_capacity_meals, committed_meals, cold_storage, has_vehicle, response_minutes,
          verification_status, verified_at, verification_note,
          contact_name, contact_email, contact_phone, people_served_weekly, hours, accent
        ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::text[],$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24)`,
        [
          n.id, n.name, n.initials, n.type, n.area, n.address, n.lat, n.lng, n.mission, n.acceptedCategories,
          n.dailyCapacityMeals, n.committedMeals, n.coldStorage, n.hasVehicle, n.responseMinutes,
          n.verification.status, n.verification.reviewedOn ?? null, n.verification.note,
          n.contact.name, n.contact.email, n.contact.phone, n.peopleServedWeekly, n.hours, n.accent,
        ],
      );
    }

    for (const d of seedDonations) {
      await client.query(
        `insert into public.listings (
          id, organization_id, title, category, description, mode,
          quantity, sale_quantity, donation_quantity, unit,
          original_price, discounted_price, pickup_deadline,
          prepared_at, expires_at, storage,
          pickup_address, pickup_area, pickup_instructions, pickup_lat, pickup_lng,
          donor_name, donor_type, donor_contact_name, donor_contact_phone, donor_contact_email,
          photo_url, draft, cancelled_at, safety_declared_at, owned_by_current_user, created_at
        ) values (
          $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32
        )`,
        [
          d.id, d.donor.id, d.title, d.category, d.description, d.mode,
          d.quantity, d.saleQuantity, d.donationQuantity, d.unit,
          d.pricing?.originalPrice ?? null, d.pricing?.discountedPrice ?? null, d.pricing?.pickupDeadline ?? null,
          d.preparedAt ?? null, d.expiresAt, d.storage,
          d.pickup.address, d.pickup.area, d.pickup.instructions ?? null, d.pickup.lat, d.pickup.lng,
          d.donor.name, d.donor.type, d.donor.contactName, d.donor.contactPhone, d.donor.contactEmail ?? null,
          d.image ?? null, Boolean(d.draft), d.cancelledAt ?? null, d.safetyDeclaredAt ?? null, d.ownedByCurrentUser, d.createdAt,
        ],
      );

      for (const r of d.reservations) {
        await client.query(
          `insert into public.reservations (id, listing_id, code, customer_name, customer_phone, quantity, unit_price, status, created_at, updated_at)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
          [r.id, d.id, r.code, r.customerName, r.customerPhone ?? null, r.quantity, r.unitPrice, r.status, r.createdAt, r.updatedAt],
        );
      }

      for (const c of d.claims) {
        await client.query(
          `insert into public.donation_claims (id, listing_id, ngo_id, quantity, status, received_quantity, match_score, created_at, updated_at)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [c.id, d.id, c.ngoId, c.quantity, c.status, c.receivedQuantity ?? null, c.matchScore ?? null, c.createdAt, c.updatedAt],
        );
      }

      for (const e of d.history) {
        await client.query(
          `insert into public.listing_events (id, listing_id, type, channel, quantity, note, actor, ref_id, created_at)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [e.id, d.id, e.type, e.channel, e.quantity ?? null, e.note, e.actor, e.refId ?? null, e.at],
        );
      }
    }
    await onSeeded?.();
  });

  return getFullState();
}

/* ------------------------------------------------------------------ */
/* Accountability: pickup codes, distribution, safety, escalations     */
/* ------------------------------------------------------------------ */

const NEEDS_MIGRATION = "The database needs the accountability update. Run `npm run db:migrate`, then try again.";

/** Postgres "undefined table / column": migration 002 hasn't been applied. */
function isMissingSchema(err: unknown) {
  const code = (err as { code?: string }).code;
  return code === "42P01" || code === "42703";
}

/** Simple brute-force guard: 5 wrong codes per claim lock it for 10 minutes (per server instance). */
const codeFailures = new Map<string, { count: number; until: number }>();
const MAX_CODE_FAILURES = 5;
const CODE_LOCK_MS = 10 * 6e4;

export async function verifyPickupCode(claimId: string, code: string | undefined): Promise<ServiceResult<true>> {
  const lock = codeFailures.get(claimId);
  if (lock && lock.count >= MAX_CODE_FAILURES && lock.until > Date.now()) {
    return { ok: false, error: "Too many wrong codes. Try again in 10 minutes or ask an admin for help." };
  }
  let stored: string | null | undefined;
  try {
    const res = await query<{ pickup_code: string | null }>("select pickup_code from public.donation_claims where id = $1", [claimId]);
    if (!res.rows[0]) return { ok: false, error: "This claim could not be found." };
    stored = res.rows[0].pickup_code;
  } catch (err) {
    if (isMissingSchema(err)) return { ok: false, error: NEEDS_MIGRATION };
    throw err;
  }
  const given = (code ?? "").replace(/\D/g, "");
  if (!stored || given !== stored) {
    const prev = lock && lock.until > Date.now() ? lock.count : 0;
    codeFailures.set(claimId, { count: prev + 1, until: Date.now() + CODE_LOCK_MS });
    return { ok: false, error: "That pickup code doesn't match. Ask the business for the 6-digit code shown on their screen." };
  }
  codeFailures.delete(claimId);
  return { ok: true, data: true };
}

export async function markPickupVerified(claimId: string) {
  try {
    await query("update public.donation_claims set pickup_verified_at = now() where id = $1 and status = 'picked_up'", [claimId]);
  } catch (err) {
    if (!isMissingSchema(err)) throw err;
  }
}

async function listingIdForClaim(claimId: string) {
  const res = await query<{ listing_id: string }>("select listing_id from public.donation_claims where id = $1", [claimId]);
  return res.rows[0]?.listing_id;
}

export async function confirmDistributionById(
  claimId: string,
  input: { mealsServed: number; note?: string },
): Promise<ServiceResult<Donation>> {
  const listingId = await listingIdForClaim(claimId);
  if (!listingId) return { ok: false, error: "This claim could not be found." };
  try {
    const outcome = await withTransaction(async (client) => {
      const res = await client.query<{ status: ClaimStatus; distributed_at: Date | null; ngo_name: string | null }>(
        `select c.status, c.distributed_at, n.name as ngo_name
           from public.donation_claims c left join public.ngos n on n.id = c.ngo_id
          where c.id = $1 for update of c`,
        [claimId],
      );
      const row = res.rows[0];
      if (!row) return "This claim could not be found.";
      if (row.status !== "received") return "Confirm receipt before confirming distribution.";
      if (row.distributed_at) return "Distribution was already confirmed.";
      const note = input.note?.trim().slice(0, 500) || null;
      const name = row.ngo_name ?? "The organization";
      await client.query(
        "update public.donation_claims set distributed_meals = $2, distributed_at = now(), distribution_note = $3, updated_at = now() where id = $1",
        [claimId, input.mealsServed, note],
      );
      await client.query(
        `insert into public.listing_events (id, listing_id, type, channel, quantity, note, actor, ref_id)
         values ($1, $2, 'distributed', 'donation', $3, $4, $5, $6)`,
        [createId("ev"), listingId, input.mealsServed, `${name} served ${input.mealsServed} meals${note ? ` — ${note}` : ""}`, name, claimId],
      );
      return null;
    });
    if (outcome) return { ok: false, error: outcome };
  } catch (err) {
    if (isMissingSchema(err)) return { ok: false, error: NEEDS_MIGRATION };
    throw err;
  }
  const updated = await getListingById(listingId);
  return updated ? { ok: true, data: updated } : { ok: false, error: "Listing could not be loaded." };
}

export async function createSafetyReport(
  listingId: string,
  input: { claimId?: string; reason: SafetyReason; details: string },
  viewer: Viewer,
): Promise<ServiceResult<Donation>> {
  if (input.claimId) {
    const owner = await listingIdForClaim(input.claimId);
    if (owner !== listingId) return { ok: false, error: "This delivery could not be found on this listing." };
  }
  const reporter = viewer.role === "ngo" ? (viewer.ngoName ?? viewer.name) : viewer.role === "business" ? (viewer.organizationName ?? viewer.name) : viewer.name;
  const reportId = createId("sr");
  try {
    await withTransaction(async (client) => {
      await client.query(
        `insert into public.safety_reports (id, listing_id, claim_id, reason, details, reported_by, reporter_role, reporter_user_id)
         values ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [reportId, listingId, input.claimId ?? null, input.reason, input.details.trim().slice(0, 1000), reporter, ROLE_LABEL[viewer.role], viewer.id],
      );
      await client.query(
        `insert into public.listing_events (id, listing_id, type, channel, note, actor, ref_id)
         values ($1, $2, 'safety_reported', 'donation', $3, $4, $5)`,
        [createId("ev"), listingId, `Safety issue reported (${input.reason})`, reporter, reportId],
      );
    });
  } catch (err) {
    if (isMissingSchema(err)) return { ok: false, error: NEEDS_MIGRATION };
    throw err;
  }
  const updated = await getListingById(listingId);
  return updated ? { ok: true, data: updated } : { ok: false, error: "Listing could not be loaded." };
}

export async function resolveListingCase(
  listingId: string,
  input: { caseId: string; action: CaseResolution["action"]; note: string },
  viewer: Viewer,
): Promise<ServiceResult<Donation>> {
  try {
    const closed = await withTransaction(async (client) => {
      const ins = await client.query(
        `insert into public.case_resolutions (listing_id, case_id, action, note, actor, actor_user_id)
         values ($1, $2, $3, $4, $5, $6) on conflict (listing_id, case_id) do nothing`,
        [listingId, input.caseId, input.action, input.note.trim().slice(0, 500), viewer.name, viewer.id],
      );
      if (!ins.rowCount) return false;
      await client.query(
        `insert into public.listing_events (id, listing_id, type, channel, note, actor, ref_id)
         values ($1, $2, 'case_resolved', 'batch', $3, $4, $5)`,
        [createId("ev"), listingId, `Case ${input.action}: ${input.note.trim().slice(0, 200) || "no note"}`, viewer.name, input.caseId],
      );
      return true;
    });
    if (!closed) return { ok: false, error: "This case is already closed." };
  } catch (err) {
    if (isMissingSchema(err)) return { ok: false, error: NEEDS_MIGRATION };
    if ((err as { code?: string }).code === "23503") return { ok: false, error: "This listing could not be found." };
    throw err;
  }
  const updated = await getListingById(listingId);
  return updated ? { ok: true, data: updated } : { ok: false, error: "Listing could not be loaded." };
}
