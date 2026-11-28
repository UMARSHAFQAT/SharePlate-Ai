/**
 * Listing service — the contract the UI talks to.
 *
 * A listing ("Donation" for backward compatibility) is one surplus batch whose
 * inventory is shared between discounted sale and NGO donation. Every mutation
 * re-checks the derived inventory so quantities can never go negative or be
 * double-allocated.
 *
 * Today these functions operate on the in-browser demo store with a small
 * simulated latency. To connect a backend, re-implement them with `fetch`
 * calls to Next.js API routes / Supabase; the signatures stay the same.
 */
import { CLAIM_META, MAX_RESERVATION_PER_ORDER, OPEN_CLAIM, canTransitionClaim } from "../constants";
import { donationOpen, getInventory, isExpired, reservationCode, saleOpen } from "../inventory";
import type {
  ClaimStatus,
  CreateDonationInput,
  Donation,
  DonationClaim,
  Reservation,
  ServiceResult,
  StatusEvent,
} from "../types";
import { createId, formatQuantity, sleep } from "../utils";
import { demoStore } from "./demo-store";

const LATENCY_MS = 450;

function nextDonationId(donations: Donation[]) {
  const max = donations.reduce((acc, d) => {
    const n = Number(d.id.replace(/\D/g, ""));
    return Number.isFinite(n) ? Math.max(acc, n) : acc;
  }, 1000);
  return `DN-${max + 1}`;
}

function event(e: Omit<StatusEvent, "id" | "at">): StatusEvent {
  return { ...e, id: createId("ev"), at: new Date().toISOString() };
}

function save(updated: Donation) {
  demoStore.update((s) => ({ ...s, donations: s.donations.map((d) => (d.id === updated.id ? updated : d)) }));
  return updated;
}

function find(id: string) {
  return demoStore.getSnapshot().donations.find((d) => d.id === id) ?? null;
}

const isWhole = (n: number) => Number.isInteger(n) && n > 0;

export async function getDonations(): Promise<Donation[]> {
  return demoStore.getSnapshot().donations;
}

export async function getDonationById(id: string): Promise<Donation | null> {
  return find(id);
}

/* ------------------------------------------------------------------ */
/* Listings                                                            */
/* ------------------------------------------------------------------ */

/** Validates allocation rules shared by the form and the service. */
export function checkAllocation(
  input: Pick<CreateDonationInput, "mode" | "quantity" | "saleQuantity" | "donationQuantity" | "originalPrice" | "discountedPrice">,
): string | null {
  const { mode, quantity, saleQuantity, donationQuantity } = input;
  if (!isWhole(quantity)) return "Total quantity must be a whole number above zero.";
  if (saleQuantity < 0 || donationQuantity < 0) return "Allocations can't be negative.";
  if (saleQuantity + donationQuantity > quantity) return "Sale and donation allocations can't exceed the batch total.";
  if (mode === "sell" && saleQuantity !== quantity) return "A sell listing allocates the whole batch to sale.";
  if (mode === "donate" && donationQuantity !== quantity) return "A donate listing allocates the whole batch to donation.";
  if (mode === "split" && (saleQuantity < 1 || donationQuantity < 1)) return "A split listing needs at least 1 unit in each channel.";
  if (mode !== "donate") {
    if (!input.originalPrice || input.originalPrice <= 0) return "Enter the original price.";
    if (!input.discountedPrice || input.discountedPrice <= 0) return "Enter the discounted price.";
    if (input.discountedPrice >= input.originalPrice) return "The discounted price must be lower than the original price.";
  }
  return null;
}

export async function createDonation(input: CreateDonationInput): Promise<ServiceResult<Donation>> {
  await sleep(LATENCY_MS + 250);
  const problem = checkAllocation(input);
  if (problem) return { ok: false, error: problem };
  if (input.donationQuantity > 0 && !input.safetyDeclared && !input.draft) {
    return { ok: false, error: "Confirm the food handling and safety declaration before donating." };
  }

  const { profile, donations } = demoStore.getSnapshot();
  const nowIso = new Date().toISOString();
  const id = nextDonationId(donations);
  const org = profile.organization;
  const sameAddress = input.address.trim().toLowerCase() === org.address.toLowerCase();
  // Demo geocoding: reuse the organization's coordinates with a small offset.
  const jitter = sameAddress ? 0 : (id.charCodeAt(id.length - 1) % 7) * 0.0012;
  const actor = input.contactName.trim();

  const donation: Donation = {
    id,
    title: input.title.trim(),
    category: input.category,
    description: input.description.trim(),
    mode: input.mode,
    quantity: input.quantity,
    saleQuantity: input.saleQuantity,
    donationQuantity: input.donationQuantity,
    unit: input.unit,
    pricing:
      input.mode !== "donate" && input.originalPrice && input.discountedPrice
        ? { originalPrice: input.originalPrice, discountedPrice: input.discountedPrice, pickupDeadline: input.pickupDeadline ?? input.expiresAt }
        : undefined,
    preparedAt: input.preparedAt || undefined,
    expiresAt: input.expiresAt,
    storage: input.storage,
    pickup: {
      address: input.address.trim(),
      area: input.area.trim() || org.area,
      instructions: input.instructions?.trim() || undefined,
      lat: org.lat + jitter,
      lng: org.lng - jitter,
    },
    donor: {
      id: org.id,
      name: org.name,
      type: org.type,
      contactName: actor,
      contactPhone: input.contactPhone.trim(),
      contactEmail: input.contactEmail?.trim() || undefined,
    },
    image: input.image,
    draft: input.draft || undefined,
    safetyDeclaredAt: input.safetyDeclared ? nowIso : undefined,
    reservations: [],
    claims: [],
    createdAt: nowIso,
    history: [
      input.draft
        ? event({ type: "draft_saved", channel: "batch", note: "Saved as draft", actor })
        : event({ type: "listed", channel: "batch", note: `Listed by ${org.name}`, actor, quantity: input.quantity }),
    ],
    ownedByCurrentUser: true,
  };

  demoStore.update((s) => ({ ...s, donations: [donation, ...s.donations] }));
  return { ok: true, data: donation };
}

export async function publishDraft(id: string): Promise<ServiceResult<Donation>> {
  await sleep(LATENCY_MS);
  const d = find(id);
  if (!d) return { ok: false, error: "This listing could not be found." };
  if (!d.draft) return { ok: false, error: "This listing is already published." };
  if (isExpired(d)) return { ok: false, error: "This draft has passed its safe collection time. Create a new listing instead." };
  const problem = checkAllocation({ ...d, originalPrice: d.pricing?.originalPrice, discountedPrice: d.pricing?.discountedPrice });
  if (problem) return { ok: false, error: problem };
  const { profile } = demoStore.getSnapshot();
  return {
    ok: true,
    data: save({
      ...d,
      draft: undefined,
      safetyDeclaredAt: d.safetyDeclaredAt ?? (d.donationQuantity > 0 ? new Date().toISOString() : undefined),
      history: [...d.history, event({ type: "published", channel: "batch", note: "Draft published", actor: profile.name, quantity: d.quantity })],
    }),
  };
}

export async function cancelDonation(id: string, reason?: string): Promise<ServiceResult<Donation>> {
  await sleep(LATENCY_MS);
  const d = find(id);
  if (!d) return { ok: false, error: "This listing could not be found." };
  if (d.cancelledAt) return { ok: false, error: "This listing is already cancelled." };
  if (d.claims.some((c) => c.status === "picked_up")) {
    return { ok: false, error: "Food from this batch is already in transit to an NGO. Confirm receipt before cancelling." };
  }
  const { profile, ngos } = demoStore.getSnapshot();
  const nowIso = new Date().toISOString();
  const released: StatusEvent[] = [];
  const reservations = d.reservations.map((r): Reservation => {
    if (r.status !== "reserved") return r;
    released.push(event({ type: "reservation_cancelled", channel: "sale", note: `${r.customerName}'s reservation released`, actor: profile.name, quantity: r.quantity, refId: r.id }));
    return { ...r, status: "cancelled", updatedAt: nowIso };
  });
  const ngoName = (ngoId: string) => ngos.find((n) => n.id === ngoId)?.name ?? "the organization";
  const claims = d.claims.map((c): DonationClaim => {
    if (c.status !== "offered" && c.status !== "accepted") return c;
    released.push(event({ type: "released", channel: "donation", note: `Claim by ${ngoName(c.ngoId)} released`, actor: profile.name, quantity: c.quantity, refId: c.id }));
    return { ...c, status: c.status === "offered" ? "declined" : "released", updatedAt: nowIso };
  });
  return {
    ok: true,
    data: save({
      ...d,
      reservations,
      claims,
      cancelledAt: nowIso,
      history: [
        ...d.history,
        ...released,
        event({ type: "cancelled", channel: "batch", note: reason ? `Cancelled: ${reason}` : "Listing cancelled", actor: profile.name }),
      ],
    }),
  };
}

/* ------------------------------------------------------------------ */
/* Customer reservations (sale channel)                                */
/* ------------------------------------------------------------------ */

export interface ReserveInput {
  customerName: string;
  customerPhone?: string;
  quantity: number;
}

export async function reserveSale(id: string, input: ReserveInput): Promise<ServiceResult<{ donation: Donation; reservation: Reservation }>> {
  await sleep(LATENCY_MS);
  const d = find(id);
  if (!d) return { ok: false, error: "This listing could not be found." };
  if (!saleOpen(d)) return { ok: false, error: "This item is no longer open for reservations." };
  if (!input.customerName.trim()) return { ok: false, error: "Enter a name for the reservation." };
  if (!isWhole(input.quantity)) return { ok: false, error: "Choose a whole number of portions." };
  if (input.quantity > MAX_RESERVATION_PER_ORDER) {
    return { ok: false, error: `You can reserve up to ${MAX_RESERVATION_PER_ORDER} per order in this demo.` };
  }
  // Re-read inventory at write time so two quick reservations can't oversell.
  const inv = getInventory(d);
  if (input.quantity > inv.saleAvailable) {
    return {
      ok: false,
      error: inv.saleAvailable === 0 ? "Sorry — this item just sold out." : `Only ${formatQuantity(inv.saleAvailable, d.unit)} left for sale.`,
    };
  }
  const nowIso = new Date().toISOString();
  const reservation: Reservation = {
    id: createId("rs"),
    code: reservationCode(Date.now() + d.reservations.length * 7919),
    customerName: input.customerName.trim(),
    customerPhone: input.customerPhone?.trim() || undefined,
    quantity: input.quantity,
    unitPrice: d.pricing!.discountedPrice,
    status: "reserved",
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  const donation = save({
    ...d,
    reservations: [...d.reservations, reservation],
    history: [
      ...d.history,
      event({
        type: "reserved",
        channel: "sale",
        note: `${reservation.customerName} reserved ${input.quantity}`,
        actor: reservation.customerName,
        quantity: input.quantity,
        refId: reservation.id,
      }),
    ],
  });
  return { ok: true, data: { donation, reservation } };
}

export async function updateReservation(id: string, reservationId: string, to: "completed" | "cancelled"): Promise<ServiceResult<Donation>> {
  await sleep(LATENCY_MS);
  const d = find(id);
  if (!d) return { ok: false, error: "This listing could not be found." };
  const r = d.reservations.find((x) => x.id === reservationId);
  if (!r) return { ok: false, error: "This reservation could not be found." };
  if (r.status !== "reserved") return { ok: false, error: "Only open reservations can be updated." };
  const { profile } = demoStore.getSnapshot();
  const nowIso = new Date().toISOString();
  return {
    ok: true,
    data: save({
      ...d,
      reservations: d.reservations.map((x) => (x.id === reservationId ? { ...x, status: to, updatedAt: nowIso } : x)),
      history: [
        ...d.history,
        to === "completed"
          ? event({ type: "sale_collected", channel: "sale", note: `${r.customerName} collected ${r.quantity} and paid at pickup`, actor: profile.name, quantity: r.quantity, refId: r.id })
          : event({ type: "reservation_cancelled", channel: "sale", note: `Reservation cancelled — ${r.quantity} returned to sale`, actor: profile.name, quantity: r.quantity, refId: r.id }),
      ],
    }),
  };
}

/* ------------------------------------------------------------------ */
/* NGO claims (donation channel)                                       */
/* ------------------------------------------------------------------ */

function ngoNameFor(ngoId: string) {
  return demoStore.getSnapshot().ngos.find((n) => n.id === ngoId)?.name;
}

function addClaim(
  id: string,
  ngoId: string,
  quantity: number,
  status: "offered" | "accepted",
  options: { note?: string; score?: number } = {},
): ServiceResult<Donation> {
  const d = find(id);
  if (!d) return { ok: false, error: "This listing could not be found." };
  const name = ngoNameFor(ngoId);
  if (!name) return { ok: false, error: "Choose an organization." };
  if (!donationOpen(d)) {
    return { ok: false, error: isExpired(d) ? "This batch has passed its safe collection time." : "This batch has no open donation allocation." };
  }
  if (!isWhole(quantity)) return { ok: false, error: "Choose a whole quantity above zero." };
  if (d.claims.some((c) => c.ngoId === ngoId && OPEN_CLAIM.includes(c.status))) {
    return { ok: false, error: `${name} already has an open claim on this batch.` };
  }
  const inv = getInventory(d);
  if (quantity > inv.donationAvailable) {
    return {
      ok: false,
      error:
        inv.donationAvailable === 0
          ? "The donation allocation is fully claimed."
          : `Only ${formatQuantity(inv.donationAvailable, d.unit)} left in the donation allocation.`,
    };
  }
  const nowIso = new Date().toISOString();
  const claim: DonationClaim = { id: createId("cl"), ngoId, quantity, status, matchScore: options.score, createdAt: nowIso, updatedAt: nowIso };
  const { profile } = demoStore.getSnapshot();
  const ev =
    status === "offered"
      ? event({ type: "offered", channel: "donation", note: options.note ?? `Offered ${quantity} to ${name}`, actor: profile.name, quantity, refId: claim.id })
      : event({ type: "accepted", channel: "donation", note: options.note ?? `${name} accepted ${quantity}`, actor: name, quantity, refId: claim.id });
  return { ok: true, data: save({ ...d, claims: [...d.claims, claim], history: [...d.history, ev] }) };
}

/** An NGO accepts part (or all) of the donation allocation directly. */
export async function claimDonation(id: string, ngoId: string, quantity: number, note?: string): Promise<ServiceResult<Donation>> {
  await sleep(LATENCY_MS);
  return addClaim(id, ngoId, quantity, "accepted", { note });
}

/** The business offers donation units to an NGO, which can accept or decline. */
export async function offerDonation(id: string, ngoId: string, quantity: number, score?: number): Promise<ServiceResult<Donation>> {
  await sleep(LATENCY_MS);
  const name = ngoNameFor(ngoId) ?? "the organization";
  return addClaim(id, ngoId, quantity, "offered", {
    score,
    note: `Offered ${quantity} to ${name}${score !== undefined ? ` via rescue coordinator (score ${score})` : ""}`,
  });
}

export async function updateClaimStatus(
  id: string,
  claimId: string,
  to: ClaimStatus,
  options: { receivedQuantity?: number } = {},
): Promise<ServiceResult<Donation>> {
  await sleep(LATENCY_MS);
  const d = find(id);
  if (!d) return { ok: false, error: "This listing could not be found." };
  const c = d.claims.find((x) => x.id === claimId);
  if (!c) return { ok: false, error: "This claim could not be found." };
  if (!canTransitionClaim(c.status, to)) {
    return { ok: false, error: `A claim that is ${CLAIM_META[c.status].label.toLowerCase()} can't move to ${CLAIM_META[to].label.toLowerCase()}.` };
  }
  if (to === "accepted" && d.cancelledAt) return { ok: false, error: "This listing was cancelled." };
  if (to === "accepted" && isExpired(d)) return { ok: false, error: "This batch has passed its safe collection time." };
  let receivedQuantity: number | undefined;
  if (to === "received") {
    receivedQuantity = options.receivedQuantity ?? c.quantity;
    if (!Number.isInteger(receivedQuantity) || receivedQuantity < 0 || receivedQuantity > c.quantity) {
      return { ok: false, error: `Received quantity must be a whole number between 0 and ${c.quantity}.` };
    }
  }
  const name = ngoNameFor(c.ngoId) ?? "The organization";
  const { profile } = demoStore.getSnapshot();
  const notes: Record<ClaimStatus, string> = {
    offered: "",
    accepted: `${name} accepted ${c.quantity}`,
    declined: `${name} declined — ${c.quantity} returned to donation pool`,
    picked_up: `Pickup confirmed by ${name}`,
    received:
      receivedQuantity !== undefined && receivedQuantity < c.quantity
        ? `${name} confirmed receipt of ${receivedQuantity} of ${c.quantity} (${c.quantity - receivedQuantity} short)`
        : `${name} confirmed receipt of ${c.quantity}`,
    released: `Claim by ${name} released — ${c.quantity} returned to donation pool`,
  };
  const nowIso = new Date().toISOString();
  return {
    ok: true,
    data: save({
      ...d,
      claims: d.claims.map((x) =>
        x.id === claimId ? { ...x, status: to, receivedQuantity: receivedQuantity ?? x.receivedQuantity, updatedAt: nowIso } : x,
      ),
      history: [
        ...d.history,
        event({
          type: to as StatusEvent["type"],
          channel: "donation",
          note: notes[to],
          actor: to === "released" ? profile.name : name,
          quantity: to === "received" ? receivedQuantity : c.quantity,
          refId: c.id,
        }),
      ],
    }),
  };
}

export function resetDemoData() {
  demoStore.reset();
}
