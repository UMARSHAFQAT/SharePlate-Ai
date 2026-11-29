import {
  CATEGORY_META,
  CLAIM_META,
  CURRENCY,
  LISTING_STATUS_META,
  MODE_META,
  RESERVATION_META,
} from "./constants";
import {
  type ImpactScope,
  categoryBreakdown,
  computeCharity,
  computeCommercial,
  computeImpact,
  scoped,
  weeklyActivity,
} from "./impact";
import { getInventory, listingStatus } from "./inventory";
import type { DemoProfile, Donation, NGO } from "./types";
import { toMeals } from "./utils";

/** Escapes a CSV cell per RFC 4180 and guards string cells against spreadsheet formula injection. */
export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  if (typeof value === "boolean") return value ? "true" : "false";

  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function csvRows(rows: unknown[][]): string {
  const body = rows.map((row) => row.map(escapeCsvCell).join(",")).join("\r\n");
  return `\uFEFF${body}\r\n`;
}

export function impactExportFilename(scope: ImpactScope, now = Date.now()): string {
  const date = new Date(now).toISOString().slice(0, 10);
  return `shareplate-impact-${scope}-${date}.csv`;
}

export interface BuildImpactCsvInput {
  donations: Donation[];
  ngos: NGO[];
  profile: DemoProfile;
  commissionRate: number;
  scope: ImpactScope;
  now?: number;
}

export function buildImpactReportCsv({
  donations,
  ngos,
  profile,
  commissionRate,
  scope,
  now = Date.now(),
}: BuildImpactCsvInput): string {
  const list = scoped(donations, scope);
  const metrics = computeImpact(donations, ngos, scope, now);
  const commercial = computeCommercial(donations, commissionRate, scope);
  const charity = computeCharity(donations, scope, now);
  const categories = categoryBreakdown(donations, scope);
  const weeks = weeklyActivity(donations, scope, now);
  const ngoMap = new Map(ngos.map((n) => [n.id, n]));

  const rows: unknown[][] = [];

  rows.push(["SharePlate AI — Impact & Revenue Report"]);
  rows.push(["Generated At (UTC)", new Date(now).toISOString()]);
  rows.push([
    "Scope",
    scope === "account" ? `My organization (${profile.organization.name})` : "Network (all organizations)",
  ]);
  rows.push(["Currency", CURRENCY]);
  rows.push(["Commission Rate (%)", Math.round(commissionRate * 100)]);
  rows.push([]);

  rows.push(["COMMERCIAL SUMMARY"]);
  rows.push(["Metric", "Value", "Notes"]);
  rows.push(["Gross Completed Sales", commercial.grossCompleted, `${CURRENCY} from collected orders`]);
  rows.push(["Completed Orders", commercial.completedSales, "Paid at pickup"]);
  rows.push(["Portions Sold", commercial.portionsSold, "Collected units"]);
  rows.push([`Platform Commission (${Math.round(commissionRate * 100)}%)`, commercial.commission, `${CURRENCY} illustrative commission`]);
  rows.push(["Estimated Net Proceeds", commercial.netProceeds, `${CURRENCY} to businesses before other costs`]);
  rows.push(["Open Reservations (Not Revenue)", commercial.activeReservations, "Awaiting customer pickup"]);
  rows.push(["Open Reserved Portions", commercial.reservedPortions, "Held until pickup"]);
  rows.push(["Open Reserved Value (Not Revenue)", commercial.reservedValue, `${CURRENCY} not counted as revenue yet`]);
  rows.push(["Cancelled Reservations", commercial.cancelledReservations, "Never charged"]);
  rows.push(["Customer Savings", commercial.customerSavings, `${CURRENCY} saved vs original prices`]);
  rows.push([]);

  rows.push(["CHARITABLE & ENVIRONMENTAL IMPACT"]);
  rows.push(["Metric", "Value", "Notes"]);
  rows.push(["Allocated for Donation", charity.allocatedForDonation, "Units allocated across non-draft, non-cancelled batches"]);
  rows.push(["Donations Accepted", charity.acceptedClaims, `${charity.awaitingNgo} offers awaiting NGO response`]);
  rows.push(["Pickups Completed", charity.pickupsCompleted, "Picked up or received by NGOs"]);
  rows.push(["Received & Confirmed Units", charity.receivedQuantity, "Confirmed on receipt"]);
  rows.push(["Pending Collections", charity.pendingCollections, "Open claims before expiry"]);
  rows.push(["Failed / Missed Collections", charity.failedCollections, "Released or expired before pickup"]);
  rows.push(["Meals Donated (incl. 8-week baseline)", metrics.mealsDonated, "Meal-equivalents"]);
  rows.push(["Food Rescued (kg)", metrics.foodRescuedKg, "Estimated at 0.42 kg per meal"]);
  rows.push(["Completed Deliveries (incl. 8-week baseline)", metrics.completedDeliveries, "Confirmed NGO deliveries"]);
  rows.push(["Delivery Success Rate (%)", Number((metrics.successRate * 100).toFixed(1)), "Delivered / (delivered + cancelled/released)"]);
  rows.push(["Active Open Batches", metrics.activeDonations, "Batches still needing action"]);
  rows.push(["Partner NGOs", metrics.partnerOrganizations, "Total NGOs in directory"]);
  rows.push([]);

  rows.push(["FOOD CATEGORY BREAKDOWN"]);
  rows.push(["Category", "Meals", "Share (%)"]);
  for (const c of categories) {
    rows.push([CATEGORY_META[c.category].label, c.meals, Number((c.share * 100).toFixed(1))]);
  }
  rows.push([]);

  rows.push(["WEEKLY ACTIVITY"]);
  rows.push(["Label", "Week Start", "Meals", "Deliveries", "Cancelled / Released"]);
  for (const w of weeks) {
    rows.push([w.label, w.weekStart, w.meals, w.deliveries, w.cancelled]);
  }
  rows.push([]);

  rows.push(["BATCH (LISTING) LEDGER"]);
  rows.push([
    "Batch ID",
    "Title",
    "Category",
    "Mode",
    "Status",
    "Donor",
    "Area",
    "Unit",
    "Total Qty",
    "Sale Allocated",
    "Sale Collected",
    "Sale Reserved",
    "Sale Available",
    "Donation Allocated",
    "Donation Received (Claimed)",
    "Donation Received (Confirmed)",
    "Donation In Progress",
    "Donation Available",
    `Original Price (${CURRENCY})`,
    `Discounted Price (${CURRENCY})`,
    `Gross Collected Sales (${CURRENCY})`,
    `Commission (${CURRENCY})`,
    `Net Proceeds (${CURRENCY})`,
    "Created At",
    "Expires At",
  ]);
  for (const d of list) {
    const inv = getInventory(d);
    const status = listingStatus(d, now);
    const batchGross = d.reservations
      .filter((r) => r.status === "completed")
      .reduce((sum, r) => sum + r.quantity * r.unitPrice, 0);
    const batchCommission = Math.round(batchGross * commissionRate);
    rows.push([
      d.id,
      d.title,
      CATEGORY_META[d.category].label,
      MODE_META[d.mode].label,
      LISTING_STATUS_META[status].label,
      d.donor.name,
      d.pickup.area,
      d.unit,
      inv.total,
      inv.saleAllocated,
      inv.saleCollected,
      inv.saleReserved,
      inv.saleAvailable,
      inv.donationAllocated,
      inv.donationReceived,
      inv.donationReceivedConfirmed,
      inv.donationOffered + inv.donationAccepted + inv.donationPickedUp,
      inv.donationAvailable,
      d.pricing?.originalPrice ?? "",
      d.pricing?.discountedPrice ?? "",
      batchGross,
      batchCommission,
      batchGross - batchCommission,
      d.createdAt,
      d.expiresAt,
    ]);
  }
  rows.push([]);

  rows.push(["CUSTOMER SALE TRANSACTIONS"]);
  rows.push([
    "Batch ID",
    "Batch Title",
    "Donor",
    "Reservation Code",
    "Customer",
    "Quantity",
    "Unit",
    `Unit Price (${CURRENCY})`,
    `Total Value (${CURRENCY})`,
    "Status",
    "Created At",
    "Updated At",
  ]);
  for (const d of list) {
    for (const r of d.reservations) {
      rows.push([
        d.id,
        d.title,
        d.donor.name,
        r.code,
        r.customerName,
        r.quantity,
        d.unit,
        r.unitPrice,
        r.quantity * r.unitPrice,
        RESERVATION_META[r.status].label,
        r.createdAt,
        r.updatedAt,
      ]);
    }
  }
  rows.push([]);

  rows.push(["NGO DONATION HANDOVERS"]);
  rows.push([
    "Batch ID",
    "Batch Title",
    "Donor",
    "NGO Name",
    "NGO Verification",
    "Claimed Qty",
    "Confirmed Received Qty",
    "Unit",
    "Meal Equivalents",
    "Match Score",
    "Status",
    "Created At",
    "Updated At",
  ]);
  for (const d of list) {
    for (const c of d.claims) {
      const ngo = ngoMap.get(c.ngoId);
      const effectiveQty = c.status === "received" ? c.receivedQuantity ?? c.quantity : c.quantity;
      rows.push([
        d.id,
        d.title,
        d.donor.name,
        ngo?.name ?? c.ngoId,
        ngo?.verification.status ?? "unknown",
        c.quantity,
        c.receivedQuantity ?? "",
        d.unit,
        toMeals(effectiveQty, d.unit),
        c.matchScore ?? "",
        CLAIM_META[c.status].label,
        c.createdAt,
        c.updatedAt,
      ]);
    }
  }

  return csvRows(rows);
}
