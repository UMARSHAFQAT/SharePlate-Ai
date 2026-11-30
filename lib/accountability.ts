/**
 * Accountability rules shared by the UI, the admin escalation queue and
 * notifications. Pure functions: every case is DERIVED from listings, claims
 * and safety reports, so nothing can drift out of sync. Only an admin's
 * decision to close a case is stored (`Donation.caseResolutions`).
 */
import { isExpired } from "./inventory";
import { getInventory } from "./inventory";
import type { Donation, DonationClaim, NGO, SafetyReason } from "./types";
import { formatQuantity, toMeals } from "./utils";

/** Warn the business, NGO and admin this long before an accepted pickup's deadline. */
export const PICKUP_ALERT_MINUTES = 60;
/** An offer with no answer for this long is escalated. */
export const STALE_OFFER_MINUTES = 30;
/** A donation portion nobody has accepted is escalated this close to expiry. */
export const UNCLAIMED_ALERT_MINUTES = 120;
/** NGOs should confirm distribution within this many hours of receipt. */
export const DISTRIBUTION_GRACE_HOURS = 24;
/** Expired problems older than this are history, not open cases. */
const LOOKBACK_HOURS = 48;

export const SAFETY_REASON_LABEL: Record<SafetyReason, string> = {
  spoiled: "Spoiled or smells off",
  temperature: "Not kept at a safe temperature",
  allergen: "Undeclared allergen",
  packaging: "Damaged or open packaging",
  contamination: "Foreign object / contamination",
  other: "Other safety concern",
};

/** 6-digit numeric one-time code, from a cryptographic RNG when available. */
export function generatePickupCode(): string {
  const n =
    typeof crypto !== "undefined" && "getRandomValues" in crypto
      ? crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000
      : Math.floor(Math.random() * 1_000_000);
  return String(n).padStart(6, "0");
}

/** Normalizes user input like "482 913" to "482913". */
export const normalizeCode = (code: string) => code.replace(/\D/g, "");

/** Minutes until the batch's safe collection deadline (negative once passed). */
export function minutesLeft(d: Pick<Donation, "expiresAt">, now = Date.now()) {
  return Math.round((new Date(d.expiresAt).getTime() - now) / 6e4);
}

/** An accepted claim whose collection deadline is close: drives missed-pickup alerts. */
export function pickupAtRisk(d: Donation, c: DonationClaim, now = Date.now()) {
  const left = minutesLeft(d, now);
  return c.status === "accepted" && left > 0 && left <= PICKUP_ALERT_MINUTES;
}

export type CaseKind =
  | "safety"
  | "missed_pickup"
  | "pickup_at_risk"
  | "unclaimed"
  | "stale_offer"
  | "repeat_declines"
  | "short_delivery"
  | "distribution_pending";

export type CaseSeverity = "critical" | "high" | "medium";

export interface EscalationCase {
  /** Stable id: `${kind}:${claimId | listingId | reportId}`. */
  id: string;
  kind: CaseKind;
  severity: CaseSeverity;
  title: string;
  detail: string;
  /** When the problem started (or will become critical), ISO. */
  at: string;
  listingId: string;
  listingTitle: string;
  business: { name: string; contactName: string; phone: string; email?: string };
  claimId?: string;
  ngo?: { id: string; name: string; contactName: string; phone: string; email: string };
  /** The claim can be released so the coordinator re-matches the food. */
  canRelease: boolean;
  /** The listing still has food to (re)match. */
  canRematch: boolean;
}

export const CASE_KIND_LABEL: Record<CaseKind, string> = {
  safety: "Food-safety report",
  missed_pickup: "Missed pickup",
  pickup_at_risk: "Pickup at risk",
  unclaimed: "Nobody accepted",
  stale_offer: "Offer unanswered",
  repeat_declines: "Declined repeatedly",
  short_delivery: "Short delivery",
  distribution_pending: "Distribution not confirmed",
};

const SEVERITY_RANK: Record<CaseSeverity, number> = { critical: 0, high: 1, medium: 2 };

/** Every open escalation case across all listings, most severe first. */
export function deriveCases(donations: Donation[], ngos: NGO[], now = Date.now()): EscalationCase[] {
  const ngoById = new Map(ngos.map((n) => [n.id, n]));
  const out: EscalationCase[] = [];
  const recent = (iso: string) => now - new Date(iso).getTime() <= LOOKBACK_HOURS * 36e5;

  for (const d of donations) {
    if (d.draft) continue;
    const resolved = new Set((d.caseResolutions ?? []).map((r) => r.caseId));
    const expired = isExpired(d, now);
    const left = minutesLeft(d, now);
    const inv = getInventory(d);
    const base = {
      listingId: d.id,
      listingTitle: d.title,
      business: { name: d.donor.name, contactName: d.donor.contactName, phone: d.donor.contactPhone, email: d.donor.contactEmail },
    };
    const ngoInfo = (c: DonationClaim) => {
      const n = ngoById.get(c.ngoId);
      return { id: c.ngoId, name: n?.name ?? "Unknown NGO", contactName: n?.contact.name ?? "", phone: n?.contact.phone ?? "", email: n?.contact.email ?? "" };
    };
    const push = (c: Omit<EscalationCase, keyof typeof base | "canRematch"> & { canRematch?: boolean }) => {
      if (!resolved.has(c.id)) out.push({ ...base, canRematch: !d.cancelledAt && !expired && inv.donationAvailable > 0, ...c });
    };

    // Safety reports are always escalated, even on cancelled or expired batches.
    for (const r of d.safetyReports ?? []) {
      const c = r.claimId ? d.claims.find((x) => x.id === r.claimId) : undefined;
      push({
        id: `safety:${r.id}`,
        kind: "safety",
        severity: "critical",
        title: `Safety report: ${SAFETY_REASON_LABEL[r.reason]}`,
        detail: `${r.reportedBy} (${r.reporterRole}): ${r.details || "No details given."}`,
        at: r.createdAt,
        claimId: c?.id,
        ngo: c ? ngoInfo(c) : undefined,
        canRelease: false,
      });
    }
    if (d.cancelledAt) continue;

    for (const c of d.claims) {
      const ngo = ngoInfo(c);
      const qty = formatQuantity(c.quantity, d.unit);
      if (c.status === "accepted" && expired && recent(d.expiresAt)) {
        push({
          id: `missed_pickup:${c.id}`,
          kind: "missed_pickup",
          severity: "critical",
          title: `${ngo.name} missed the pickup`,
          detail: `${qty} were accepted but never collected before the safe collection time passed.`,
          at: d.expiresAt,
          claimId: c.id,
          ngo,
          canRelease: true,
        });
      } else if (pickupAtRisk(d, c, now)) {
        push({
          id: `pickup_at_risk:${c.id}`,
          kind: "pickup_at_risk",
          severity: "high",
          title: `${ngo.name} hasn't collected yet`,
          detail: `${qty} must be collected in ${left} min. Contact the NGO or release the claim so another NGO can take it.`,
          at: new Date(new Date(d.expiresAt).getTime() - PICKUP_ALERT_MINUTES * 6e4).toISOString(),
          claimId: c.id,
          ngo,
          canRelease: true,
        });
      } else if (c.status === "offered" && !expired && now - new Date(c.createdAt).getTime() > STALE_OFFER_MINUTES * 6e4) {
        push({
          id: `stale_offer:${c.id}`,
          kind: "stale_offer",
          severity: left <= UNCLAIMED_ALERT_MINUTES ? "high" : "medium",
          title: `${ngo.name} hasn't answered an offer`,
          detail: `Offered ${qty} ${Math.round((now - new Date(c.createdAt).getTime()) / 6e4)} min ago. ${left} min left before the food expires.`,
          at: new Date(new Date(c.createdAt).getTime() + STALE_OFFER_MINUTES * 6e4).toISOString(),
          claimId: c.id,
          ngo,
          canRelease: false,
        });
      } else if (c.status === "received" && c.receivedQuantity !== undefined && c.receivedQuantity < c.quantity && recent(c.updatedAt)) {
        push({
          id: `short_delivery:${c.id}`,
          kind: "short_delivery",
          severity: "medium",
          title: `Short delivery to ${ngo.name}`,
          detail: `${c.receivedQuantity} of ${c.quantity} received: ${formatQuantity(c.quantity - c.receivedQuantity, d.unit)} unaccounted for.`,
          at: c.updatedAt,
          claimId: c.id,
          ngo,
          canRelease: false,
        });
      } else if (
        c.status === "received" &&
        !c.distributedAt &&
        now - new Date(c.updatedAt).getTime() > DISTRIBUTION_GRACE_HOURS * 36e5 &&
        now - new Date(c.updatedAt).getTime() <= (DISTRIBUTION_GRACE_HOURS + LOOKBACK_HOURS) * 36e5
      ) {
        push({
          id: `distribution_pending:${c.id}`,
          kind: "distribution_pending",
          severity: "medium",
          title: `${ngo.name} hasn't confirmed distribution`,
          detail: `Received ${formatQuantity(c.receivedQuantity ?? c.quantity, d.unit)} over ${DISTRIBUTION_GRACE_HOURS} h ago with no confirmation that it reached people.`,
          at: new Date(new Date(c.updatedAt).getTime() + DISTRIBUTION_GRACE_HOURS * 36e5).toISOString(),
          claimId: c.id,
          ngo,
          canRelease: false,
        });
      }
    }

    // Listing level: donation portion nobody took.
    const hasActive = d.claims.some((c) => c.status === "offered" || c.status === "accepted" || c.status === "picked_up");
    if (d.donationQuantity > 0 && inv.donationAvailable > 0 && !hasActive) {
      if (expired && recent(d.expiresAt)) {
        push({
          id: `unclaimed:${d.id}`,
          kind: "unclaimed",
          severity: "critical",
          title: "Donation expired with nobody accepting it",
          detail: `${formatQuantity(inv.donationAvailable, d.unit)} (≈ ${toMeals(inv.donationAvailable, d.unit)} meals) were never claimed by an NGO.`,
          at: d.expiresAt,
          canRelease: false,
        });
      } else if (!expired && left <= UNCLAIMED_ALERT_MINUTES) {
        push({
          id: `unclaimed:${d.id}`,
          kind: "unclaimed",
          severity: "high",
          title: "No NGO has accepted this donation yet",
          detail: `${formatQuantity(inv.donationAvailable, d.unit)} open, ${left} min until the food expires.`,
          at: new Date(new Date(d.expiresAt).getTime() - UNCLAIMED_ALERT_MINUTES * 6e4).toISOString(),
          canRelease: false,
        });
      }
    }
    const declines = d.claims.filter((c) => c.status === "declined").length;
    if (declines >= 2 && inv.donationAvailable > 0 && !expired) {
      push({
        id: `repeat_declines:${d.id}`,
        kind: "repeat_declines",
        severity: "medium",
        title: `Declined by ${declines} NGOs`,
        detail: "The AI coordinator's first choices said no. Check the food details, or contact NGOs directly.",
        at: d.claims.filter((c) => c.status === "declined").map((c) => c.updatedAt).sort().at(-1) ?? d.createdAt,
        canRelease: false,
      });
    }
  }

  return out.sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || b.at.localeCompare(a.at));
}
