/**
 * Impact & revenue calculations (demo).
 *
 * Charitable figures combine a fictional historical baseline with NGO handovers
 * recorded in this session. Commercial figures come ONLY from reservation
 * records — a reservation is never counted as revenue until it is collected.
 */
import { FOOD_CATEGORIES, OPEN_CLAIM } from "./constants";
import { getInventory, isExpired, isOpen } from "./inventory";
import { HISTORICAL_CATEGORY_SHARE, HISTORICAL_WEEKS, OWN_ACCOUNT_SHARE } from "./mock-data";
import type { CategoryBreakdown, CharityMetrics, CommercialMetrics, Donation, ImpactMetrics, NGO, WeeklyActivity } from "./types";
import { mealsToKg, toMeals } from "./utils";

export type ImpactScope = "network" | "account";

const WEEK = 7 * 864e5;

function scopeFactor(scope: ImpactScope) {
  return scope === "account" ? OWN_ACCOUNT_SHARE : 1;
}

export function scoped(donations: Donation[], scope: ImpactScope) {
  return scope === "account" ? donations.filter((d) => d.ownedByCurrentUser) : donations;
}

/** Received NGO handovers in the live session, with confirmed quantities. */
function receivedClaims(donations: Donation[]) {
  return donations.flatMap((d) =>
    d.claims.filter((c) => c.status === "received").map((c) => ({ donation: d, claim: c, meals: toMeals(c.receivedQuantity ?? c.quantity, d.unit) })),
  );
}

export function computeImpact(donations: Donation[], ngos: NGO[], scope: ImpactScope = "network", now = Date.now()): ImpactMetrics {
  const f = scopeFactor(scope);
  const live = scoped(donations, scope);
  const hist = HISTORICAL_WEEKS.reduce(
    (acc, w) => ({
      meals: acc.meals + Math.round(w.meals * f),
      deliveries: acc.deliveries + Math.round(w.deliveries * f),
      cancelled: acc.cancelled + Math.round(w.cancelled * f),
    }),
    { meals: 0, deliveries: 0, cancelled: 0 },
  );
  const received = receivedClaims(live);
  const failed = live.reduce((n, d) => n + d.claims.filter((c) => c.status === "released").length, 0);
  const mealsDonated = hist.meals + received.reduce((sum, r) => sum + r.meals, 0);
  const completedDeliveries = hist.deliveries + received.length;
  const closed = completedDeliveries + hist.cancelled + failed;

  return {
    mealsDonated,
    foodRescuedKg: mealsToKg(mealsDonated),
    completedDeliveries,
    activeDonations: live.filter((d) => isOpen(d, now)).length,
    successRate: closed ? completedDeliveries / closed : 0,
    partnerOrganizations: ngos.length,
  };
}

export function computeCommercial(donations: Donation[], commissionRate: number, scope: ImpactScope = "network"): CommercialMetrics {
  const reservations = scoped(donations, scope).flatMap((d) => d.reservations.map((r) => ({ r, d })));
  const open = reservations.filter(({ r }) => r.status === "reserved");
  const done = reservations.filter(({ r }) => r.status === "completed");
  const grossCompleted = done.reduce((s, { r }) => s + r.quantity * r.unitPrice, 0);
  const commission = Math.round(grossCompleted * commissionRate);
  const fullPrice = done.reduce((s, { r, d }) => s + r.quantity * (d.pricing?.originalPrice ?? r.unitPrice), 0);
  return {
    activeReservations: open.length,
    reservedPortions: open.reduce((s, { r }) => s + r.quantity, 0),
    reservedValue: open.reduce((s, { r }) => s + r.quantity * r.unitPrice, 0),
    completedSales: done.length,
    portionsSold: done.reduce((s, { r }) => s + r.quantity, 0),
    grossCompleted,
    commissionRate,
    commission,
    netProceeds: grossCompleted - commission,
    cancelledReservations: reservations.filter(({ r }) => r.status === "cancelled").length,
    customerSavings: fullPrice - grossCompleted,
  };
}

export function computeCharity(donations: Donation[], scope: ImpactScope = "network", now = Date.now()): CharityMetrics {
  const live = scoped(donations, scope).filter((d) => !d.draft);
  const claims = live.flatMap((d) => d.claims.map((c) => ({ c, d })));
  return {
    allocatedForDonation: live.filter((d) => !d.cancelledAt).reduce((s, d) => s + d.donationQuantity, 0),
    awaitingNgo: claims.filter(({ c }) => c.status === "offered").length,
    acceptedClaims: claims.filter(({ c }) => c.status !== "offered" && c.status !== "declined").length,
    pickupsCompleted: claims.filter(({ c }) => c.status === "picked_up" || c.status === "received").length,
    receivedQuantity: claims.filter(({ c }) => c.status === "received").reduce((s, { c }) => s + (c.receivedQuantity ?? c.quantity), 0),
    pendingCollections: claims.filter(({ c, d }) => OPEN_CLAIM.includes(c.status) && !isExpired(d, now)).length,
    failedCollections: claims.filter(({ c, d }) => c.status === "released" || (OPEN_CLAIM.includes(c.status) && c.status !== "picked_up" && isExpired(d, now))).length,
  };
}

export interface ChannelSplit {
  saleAllocated: number;
  donationAllocated: number;
  saleCollected: number;
  saleReserved: number;
  saleOpen: number;
  donationReceived: number;
  donationInProgress: number;
  donationOpen: number;
  total: number;
}

/** How listed surplus is distributed between channels and how far each has progressed. */
export function channelSplit(donations: Donation[], now = Date.now()): ChannelSplit {
  const out: ChannelSplit = { saleAllocated: 0, donationAllocated: 0, saleCollected: 0, saleReserved: 0, saleOpen: 0, donationReceived: 0, donationInProgress: 0, donationOpen: 0, total: 0 };
  for (const d of donations) {
    if (d.draft || d.cancelledAt) continue;
    const inv = getInventory(d);
    const expired = isExpired(d, now);
    out.total += inv.total;
    out.saleAllocated += inv.saleAllocated;
    out.donationAllocated += inv.donationAllocated;
    out.saleCollected += inv.saleCollected;
    out.saleReserved += inv.saleReserved;
    out.saleOpen += expired ? 0 : inv.saleAvailable;
    out.donationReceived += inv.donationReceived;
    out.donationInProgress += inv.donationOffered + inv.donationAccepted + inv.donationPickedUp;
    out.donationOpen += expired ? 0 : inv.donationAvailable;
  }
  return out;
}

export function weeklyActivity(donations: Donation[], scope: ImpactScope = "network", now = Date.now()): WeeklyActivity[] {
  const f = scopeFactor(scope);
  const live = scoped(donations, scope);
  const fmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
  const weeks: WeeklyActivity[] = HISTORICAL_WEEKS.map((w, i) => {
    const start = new Date(now - (HISTORICAL_WEEKS.length - i) * WEEK);
    return {
      weekStart: start.toISOString(),
      label: fmt.format(start),
      meals: Math.round(w.meals * f),
      deliveries: Math.round(w.deliveries * f),
      cancelled: Math.round(w.cancelled * f),
    };
  });
  const received = receivedClaims(live);
  weeks.push({
    weekStart: new Date(now).toISOString(),
    label: "This week",
    meals: received.reduce((sum, r) => sum + r.meals, 0),
    deliveries: received.length,
    cancelled: live.reduce((n, d) => n + d.claims.filter((c) => c.status === "released").length, 0),
  });
  return weeks;
}

export function categoryBreakdown(donations: Donation[], scope: ImpactScope = "network"): CategoryBreakdown[] {
  const f = scopeFactor(scope);
  const received = receivedClaims(scoped(donations, scope));
  const histTotal = HISTORICAL_WEEKS.reduce((sum, w) => sum + Math.round(w.meals * f), 0);
  const rows = FOOD_CATEGORIES.map((category) => ({
    category,
    meals:
      Math.round(histTotal * HISTORICAL_CATEGORY_SHARE[category]) +
      received.filter((r) => r.donation.category === category).reduce((sum, r) => sum + r.meals, 0),
  }));
  const total = rows.reduce((sum, r) => sum + r.meals, 0) || 1;
  return rows.map((r) => ({ ...r, share: r.meals / total })).sort((a, b) => b.meals - a.meals);
}
