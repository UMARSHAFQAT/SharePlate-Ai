/**
 * Ownership rules shared by the API routes. Each returns an error response,
 * or null when the viewer may act.
 *
 * - A business may only manage its own listings and their reservations and claims.
 * - An NGO may only respond to and complete its own claims.
 * - A customer may only cancel their own reservations.
 * - Admins may act on everything.
 */
import type { NextResponse } from "next/server";
import type { Viewer } from "../auth";
import type { ClaimStatus } from "../types";
import { apiError } from "./api";
import { query } from "./db";

const forbidden = (msg: string) => apiError(msg, 403, "FORBIDDEN");

export async function guardListingOwner(viewer: Viewer, listingId: string): Promise<NextResponse | null> {
  if (viewer.role === "admin") return null;
  const res = await query<{ organization_id: string }>("select organization_id from public.listings where id = $1", [listingId]);
  const row = res.rows[0];
  if (!row) return apiError("This listing could not be found.", 404);
  if (viewer.role !== "business" || row.organization_id !== viewer.organizationId) {
    return forbidden("Only the business that listed this food can manage it.");
  }
  return null;
}

/** Which claim transitions each side of the handover performs. */
const NGO_CLAIM_STEPS: ClaimStatus[] = ["accepted", "declined", "picked_up", "received", "released"];
const BUSINESS_CLAIM_STEPS: ClaimStatus[] = ["picked_up", "released"];

export async function guardClaim(viewer: Viewer, claimId: string, to: ClaimStatus): Promise<NextResponse | null> {
  if (viewer.role === "admin") return null;
  const res = await query<{ ngo_id: string; organization_id: string }>(
    `select c.ngo_id, l.organization_id
       from public.donation_claims c join public.listings l on l.id = c.listing_id
      where c.id = $1`,
    [claimId],
  );
  const row = res.rows[0];
  if (!row) return apiError("This claim could not be found.", 404);
  if (viewer.role === "ngo") {
    if (row.ngo_id !== viewer.ngoId) return forbidden("This claim belongs to another organization.");
    if (!NGO_CLAIM_STEPS.includes(to)) return forbidden("NGOs can't make this change.");
    return null;
  }
  if (viewer.role === "business") {
    if (row.organization_id !== viewer.organizationId) return forbidden("This claim is on another business's listing.");
    if (!BUSINESS_CLAIM_STEPS.includes(to)) return forbidden("Only the NGO can accept, decline or confirm receipt of a donation.");
    return null;
  }
  return forbidden("Your account can't change donation claims.");
}

export async function guardReservation(viewer: Viewer, reservationId: string, to: "completed" | "cancelled"): Promise<NextResponse | null> {
  if (viewer.role === "admin") return null;
  const res = await query<{ organization_id: string; customer_user_id: string | null }>(
    `select l.organization_id, r.customer_user_id
       from public.reservations r join public.listings l on l.id = r.listing_id
      where r.id = $1`,
    [reservationId],
  );
  const row = res.rows[0];
  if (!row) return apiError("This reservation could not be found.", 404);
  if (viewer.role === "business") {
    return row.organization_id === viewer.organizationId ? null : forbidden("This reservation is for another business.");
  }
  if (viewer.role === "customer") {
    if (row.customer_user_id !== viewer.id) return forbidden("This reservation belongs to another customer.");
    return to === "cancelled" ? null : forbidden("Only the business can mark a reservation as collected.");
  }
  return forbidden("Your account can't change reservations.");
}
