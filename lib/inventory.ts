/**
 * Shared inventory — the single source of truth for how one surplus batch is
 * split between discounted sale and NGO donation.
 *
 * Nothing here is stored: every figure is derived from the batch's allocations,
 * its customer reservations and its NGO claims, so all screens stay consistent.
 */
import { ACTIVE_CLAIM, OPEN_CLAIM, PICKUP_HOLD_MINUTES } from "./constants";
import type { Donation, ListingStatus, Reservation } from "./types";
import { toMeals } from "./utils";

export interface Inventory {
  total: number;
  saleAllocated: number;
  donationAllocated: number;
  /** Batch units not allocated to either channel. */
  unallocated: number;

  /** Sale portions held by customers, not yet collected. */
  saleReserved: number;
  /** Sale portions collected (completed sales). */
  saleCollected: number;
  /** Sale portions still open to new reservations. */
  saleAvailable: number;

  /** Donation units offered to an NGO, awaiting their response. */
  donationOffered: number;
  /** Donation units accepted by an NGO, not yet picked up. */
  donationAccepted: number;
  donationPickedUp: number;
  /** Donation units with receipt confirmed by the NGO (claimed quantity). */
  donationReceived: number;
  /** Quantity the NGOs actually confirmed on receipt. */
  donationReceivedConfirmed: number;
  /** All donation units committed to NGOs (offered → received). */
  donationCommitted: number;
  /** Donation units still open for an NGO to claim. */
  donationAvailable: number;

  /** Units physically handed over to customers or NGOs. */
  handedOver: number;
  /** Units reserved or claimed and waiting for handover. */
  pendingHandover: number;
}

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

export function getInventory(d: Donation): Inventory {
  const saleReserved = sum(d.reservations.filter((r) => r.status === "reserved").map((r) => r.quantity));
  const saleCollected = sum(d.reservations.filter((r) => r.status === "completed").map((r) => r.quantity));
  const claimQty = (status: string) => sum(d.claims.filter((c) => c.status === status).map((c) => c.quantity));
  const donationOffered = claimQty("offered");
  const donationAccepted = claimQty("accepted");
  const donationPickedUp = claimQty("picked_up");
  const donationReceived = claimQty("received");
  const donationReceivedConfirmed = sum(d.claims.filter((c) => c.status === "received").map((c) => c.receivedQuantity ?? c.quantity));
  const donationCommitted = sum(d.claims.filter((c) => ACTIVE_CLAIM.includes(c.status)).map((c) => c.quantity));

  return {
    total: d.quantity,
    saleAllocated: d.saleQuantity,
    donationAllocated: d.donationQuantity,
    unallocated: Math.max(0, d.quantity - d.saleQuantity - d.donationQuantity),
    saleReserved,
    saleCollected,
    saleAvailable: Math.max(0, d.saleQuantity - saleReserved - saleCollected),
    donationOffered,
    donationAccepted,
    donationPickedUp,
    donationReceived,
    donationReceivedConfirmed,
    donationCommitted,
    donationAvailable: Math.max(0, d.donationQuantity - donationCommitted),
    handedOver: saleCollected + donationPickedUp + donationReceived,
    pendingHandover: saleReserved + donationOffered + donationAccepted,
  };
}

export function isExpired(d: Donation, now = Date.now()) {
  return new Date(d.expiresAt).getTime() <= now;
}

/** Latest time a customer can collect an order: a short hold, never past the pickup window. */
export function collectBy(r: Pick<Reservation, "createdAt">, d: Pick<Donation, "expiresAt" | "pricing">): string {
  const hold = new Date(r.createdAt).getTime() + PICKUP_HOLD_MINUTES * 60_000;
  const window = Math.min(new Date(d.pricing?.pickupDeadline ?? d.expiresAt).getTime(), new Date(d.expiresAt).getTime());
  return new Date(Math.min(hold, window)).toISOString();
}

/** Customers can reserve only before the sale pickup deadline (and the safe-collection time). */
export function saleOpen(d: Donation, now = Date.now()) {
  if (d.draft || d.cancelledAt || d.saleQuantity <= 0 || !d.pricing) return false;
  const deadline = Math.min(new Date(d.pricing.pickupDeadline).getTime(), new Date(d.expiresAt).getTime());
  return deadline > now;
}

export function donationOpen(d: Donation, now = Date.now()) {
  return !d.draft && !d.cancelledAt && d.donationQuantity > 0 && !isExpired(d, now);
}

/** True while the batch can still receive reservations or claims. */
export function isLive(d: Donation, now = Date.now()) {
  if (d.draft || d.cancelledAt || isExpired(d, now)) return false;
  const inv = getInventory(d);
  return (saleOpen(d, now) && inv.saleAvailable > 0) || inv.donationAvailable > 0;
}

/** True when anything on the batch still needs an action (open stock or a pending handover). */
export function isOpen(d: Donation, now = Date.now()) {
  const s = listingStatus(d, now);
  return s !== "completed" && s !== "cancelled" && s !== "expired" && s !== "draft" && !(s === "partially_completed" && !hasPending(d, now));
}

function hasPending(d: Donation, now: number) {
  const inv = getInventory(d);
  return inv.pendingHandover > 0 || inv.donationPickedUp > 0 || (!isExpired(d, now) && (inv.saleAvailable > 0 || inv.donationAvailable > 0));
}

/**
 * Batch status, derived in priority order:
 * draft → cancelled → completed → partially completed → expired →
 * donation pending / fully reserved → partially reserved → available.
 */
export function listingStatus(d: Donation, now = Date.now()): ListingStatus {
  if (d.draft) return "draft";
  if (d.cancelledAt) return "cancelled";
  const inv = getInventory(d);
  const allocated = inv.saleAllocated + inv.donationAllocated;
  const finished = inv.saleCollected + inv.donationReceived;
  if (allocated > 0 && finished >= allocated) return "completed";
  if (finished > 0 || inv.donationPickedUp > 0) return "partially_completed";
  const expired = isExpired(d, now);
  const saleLeft = saleOpen(d, now) ? inv.saleAvailable : 0;
  const reservedLike = inv.saleReserved + inv.donationOffered + inv.donationAccepted;
  if (expired && reservedLike === 0) return "expired";
  const available = saleLeft + (expired ? 0 : inv.donationAvailable);
  const openClaims = d.claims.some((c) => OPEN_CLAIM.includes(c.status));
  if (available === 0) return openClaims ? "donation_pending" : "fully_reserved";
  if (reservedLike > 0) return "partially_reserved";
  return "available";
}

/** Meal-equivalents of an arbitrary quantity of this batch. */
export function mealsFor(d: Donation, quantity: number) {
  return toMeals(quantity, d.unit);
}

export function discountPercent(original: number, discounted: number) {
  if (!original || discounted >= original) return 0;
  return Math.round((1 - discounted / original) * 100);
}

/** Reservation code like "SP-4K7Q". */
export function reservationCode(seed: number) {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let n = Math.abs(Math.floor(seed)) || 1;
  let out = "";
  for (let i = 0; i < 4; i++) {
    out += alphabet[n % alphabet.length];
    n = Math.floor(n / alphabet.length) + (i + 7) * 31;
  }
  return `SP-${out}`;
}
