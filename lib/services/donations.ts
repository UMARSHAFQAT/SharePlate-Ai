/**
 * Listing service — the contract the UI talks to.
 *
 * Routes requests to `/api/listings/*` when Supabase is connected, or uses the
 * in-browser demo store when running without `.env.local` credentials.
 */
import { SAFETY_REASON_LABEL, generatePickupCode, normalizeCode } from "../accountability";
import { CLAIM_META, MAX_RESERVATION_PER_ORDER, OPEN_CLAIM, canTransitionClaim } from "../constants";
import { donationOpen, getInventory, isExpired, reservationCode, saleOpen } from "../inventory";
import { resolveLahoreCoords } from "../locations";
import type {
  CaseResolution,
  ClaimStatus,
  CreateDonationInput,
  Donation,
  DonationClaim,
  Reservation,
  SafetyReason,
  SafetyReport,
  ServiceResult,
  StatusEvent,
} from "../types";
import { createId, formatQuantity, sleep } from "../utils";
import { checkAllocation, checkListingTimes } from "../validation";
import { demoStore } from "./demo-store";
import { apiRequest } from "./http";

export { checkAllocation };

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
  await demoStore.readyPromise();
  if (demoStore.isRemote()) {
    const res = await apiRequest<Donation[]>("/api/listings");
    if (res.ok) {
      demoStore.setServerSnapshot({ donations: res.data });
      return res.data;
    }
  }
  return demoStore.getSnapshot().donations;
}

export async function getDonationById(id: string): Promise<Donation | null> {
  await demoStore.readyPromise();
  if (demoStore.isRemote()) {
    const res = await apiRequest<Donation>(`/api/listings/${encodeURIComponent(id)}`);
    if (res.ok) {
      demoStore.replaceDonation(res.data, { broadcast: false });
      return res.data;
    }
    return null;
  }
  return find(id);
}

/* ------------------------------------------------------------------ */
/* Listings                                                            */
/* ------------------------------------------------------------------ */

export async function createDonation(input: CreateDonationInput): Promise<ServiceResult<Donation>> {
  await demoStore.readyPromise();
  if (demoStore.isRemote()) {
    const res = await apiRequest<Donation>("/api/listings", {
      method: "POST",
      body: JSON.stringify(input),
    });
    if (res.ok) demoStore.replaceDonation(res.data);
    return res;
  }

  await sleep(LATENCY_MS + 250);
  const problem = checkAllocation(input) ?? checkListingTimes(input);
  if (problem) return { ok: false, error: problem };
  if (input.donationQuantity > 0 && !input.safetyDeclared && !input.draft) {
    return { ok: false, error: "Confirm the food handling and safety declaration before donating." };
  }

  const { profile, donations } = demoStore.getSnapshot();
  const nowIso = new Date().toISOString();
  const id = nextDonationId(donations);
  const org = profile.organization;
  const sameAddress = input.address.trim().toLowerCase() === org.address.toLowerCase() && input.area.trim().toLowerCase() === org.area.toLowerCase();
  const coords = sameAddress ? { lat: org.lat, lng: org.lng } : resolveLahoreCoords(input.area, input.address, org);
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
      lat: coords.lat,
      lng: coords.lng,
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
  await demoStore.readyPromise();
  if (demoStore.isRemote()) {
    const res = await apiRequest<Donation>(`/api/listings/${encodeURIComponent(id)}/publish`, { method: "POST" });
    if (res.ok) demoStore.replaceDonation(res.data);
    return res;
  }

  await sleep(LATENCY_MS);
  const d = find(id);
  if (!d) return { ok: false, error: "This listing could not be found." };
  if (!d.draft) return { ok: false, error: "This listing is already published." };
  if (isExpired(d)) return { ok: false, error: "This draft has passed its safe collection time. Create a new listing instead." };
  if (d.donationQuantity > 0 && !d.safetyDeclaredAt) {
    return { ok: false, error: "Edit the draft and confirm the food handling and safety declaration before publishing a donation." };
  }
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

export async function updateDraft(id: string, input: CreateDonationInput): Promise<ServiceResult<Donation>> {
  await demoStore.readyPromise();
  if (demoStore.isRemote()) {
    const res = await apiRequest<Donation>(`/api/listings/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
    if (res.ok) demoStore.replaceDonation(res.data);
    return res;
  }

  await sleep(LATENCY_MS + 150);
  const d = find(id);
  if (!d) return { ok: false, error: "This listing could not be found." };
  if (d.cancelledAt) return { ok: false, error: "Cancelled listings cannot be edited." };
  if (!d.draft) return { ok: false, error: "Only draft listings can be edited." };

  const problem = checkAllocation(input) ?? checkListingTimes(input);
  if (problem) return { ok: false, error: problem };
  if (input.donationQuantity > 0 && !input.safetyDeclared && !input.draft) {
    return { ok: false, error: "Confirm the food handling and safety declaration before publishing." };
  }

  const { profile } = demoStore.getSnapshot();
  const org = profile.organization;
  const nowIso = new Date().toISOString();
  const actor = input.contactName.trim();
  const sameAddress = input.address.trim().toLowerCase() === org.address.toLowerCase() && input.area.trim().toLowerCase() === org.area.toLowerCase();
  const coords = sameAddress ? { lat: org.lat, lng: org.lng } : resolveLahoreCoords(input.area, input.address, org);
  const publishing = !input.draft;

  return {
    ok: true,
    data: save({
      ...d,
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
        lat: coords.lat,
        lng: coords.lng,
      },
      donor: {
        ...d.donor,
        contactName: actor,
        contactPhone: input.contactPhone.trim(),
        contactEmail: input.contactEmail?.trim() || undefined,
      },
      image: input.image,
      draft: input.draft || undefined,
      safetyDeclaredAt: input.safetyDeclared ? d.safetyDeclaredAt ?? nowIso : undefined,
      history: [
        ...d.history,
        publishing
          ? event({ type: "published", channel: "batch", note: "Draft updated and published", actor, quantity: input.quantity })
          : event({ type: "draft_saved", channel: "batch", note: "Draft updated", actor }),
      ],
    }),
  };
}

export async function cancelDonation(id: string, reason?: string): Promise<ServiceResult<Donation>> {
  await demoStore.readyPromise();
  if (demoStore.isRemote()) {
    const res = await apiRequest<Donation>(`/api/listings/${encodeURIComponent(id)}/cancel`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
    if (res.ok) demoStore.replaceDonation(res.data);
    return res;
  }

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
  await demoStore.readyPromise();
  if (demoStore.isRemote()) {
    const res = await apiRequest<{ donation: Donation; reservation: Reservation }>(
      `/api/listings/${encodeURIComponent(id)}/reservations`,
      { method: "POST", body: JSON.stringify(input) },
    );
    if (res.ok) demoStore.replaceDonation(res.data.donation);
    return res;
  }

  await sleep(LATENCY_MS);
  const d = find(id);
  if (!d) return { ok: false, error: "This listing could not be found." };
  if (!saleOpen(d)) return { ok: false, error: "This item is no longer open for reservations." };
  if (!input.customerName.trim()) return { ok: false, error: "Enter a name for the reservation." };
  if (!isWhole(input.quantity)) return { ok: false, error: "Choose a whole number of portions." };
  if (input.quantity > MAX_RESERVATION_PER_ORDER) {
    return { ok: false, error: `You can reserve up to ${MAX_RESERVATION_PER_ORDER} per order in this demo.` };
  }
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
  await demoStore.readyPromise();
  if (demoStore.isRemote()) {
    const res = await apiRequest<Donation>(`/api/reservations/${encodeURIComponent(reservationId)}`, {
      method: "PATCH",
      body: JSON.stringify({ listingId: id, to }),
    });
    if (res.ok) demoStore.replaceDonation(res.data);
    return res;
  }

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
  const claim: DonationClaim = {
    id: createId("cl"),
    ngoId,
    quantity,
    status,
    matchScore: options.score,
    pickupCode: generatePickupCode(),
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  const { profile } = demoStore.getSnapshot();
  const ev =
    status === "offered"
      ? event({ type: "offered", channel: "donation", note: options.note ?? `Offered ${quantity} to ${name}`, actor: profile.name, quantity, refId: claim.id })
      : event({ type: "accepted", channel: "donation", note: options.note ?? `${name} accepted ${quantity}`, actor: name, quantity, refId: claim.id });
  return { ok: true, data: save({ ...d, claims: [...d.claims, claim], history: [...d.history, ev] }) };
}

/** An NGO accepts part (or all) of the donation allocation directly. */
export async function claimDonation(id: string, ngoId: string, quantity: number, note?: string): Promise<ServiceResult<Donation>> {
  await demoStore.readyPromise();
  if (demoStore.isRemote()) {
    const res = await apiRequest<Donation>(`/api/listings/${encodeURIComponent(id)}/claims`, {
      method: "POST",
      body: JSON.stringify({ ngoId, quantity, note }),
    });
    if (res.ok) demoStore.replaceDonation(res.data);
    return res;
  }
  await sleep(LATENCY_MS);
  return addClaim(id, ngoId, quantity, "accepted", { note });
}

/** The business offers donation units to an NGO, which can accept or decline. */
export async function offerDonation(id: string, ngoId: string, quantity: number, score?: number): Promise<ServiceResult<Donation>> {
  await demoStore.readyPromise();
  if (demoStore.isRemote()) {
    const res = await apiRequest<Donation>(`/api/listings/${encodeURIComponent(id)}/offers`, {
      method: "POST",
      body: JSON.stringify({ ngoId, quantity, score }),
    });
    if (res.ok) demoStore.replaceDonation(res.data);
    return res;
  }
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
  options: { receivedQuantity?: number; pickupCode?: string } = {},
): Promise<ServiceResult<Donation>> {
  await demoStore.readyPromise();
  if (demoStore.isRemote()) {
    const res = await apiRequest<Donation>(`/api/claims/${encodeURIComponent(claimId)}`, {
      method: "PATCH",
      body: JSON.stringify({ listingId: id, to, receivedQuantity: options.receivedQuantity, pickupCode: options.pickupCode }),
    });
    if (res.ok) demoStore.replaceDonation(res.data);
    return res;
  }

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
  if (to === "picked_up" && (!c.pickupCode || normalizeCode(options.pickupCode ?? "") !== c.pickupCode)) {
    return { ok: false, error: "That pickup code doesn't match. Ask the business for the 6-digit code shown on their screen." };
  }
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
    picked_up: `Pickup verified with handover code by ${name}`,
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
        x.id === claimId
          ? {
              ...x,
              status: to,
              receivedQuantity: receivedQuantity ?? x.receivedQuantity,
              pickupVerifiedAt: to === "picked_up" ? nowIso : x.pickupVerifiedAt,
              updatedAt: nowIso,
            }
          : x,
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

/* ------------------------------------------------------------------ */
/* Accountability: distribution, safety reports, escalation cases      */
/* ------------------------------------------------------------------ */

/** The NGO confirms the received food reached people. */
export async function confirmDistribution(
  id: string,
  claimId: string,
  input: { mealsServed: number; note?: string },
): Promise<ServiceResult<Donation>> {
  await demoStore.readyPromise();
  if (demoStore.isRemote()) {
    const res = await apiRequest<Donation>(`/api/claims/${encodeURIComponent(claimId)}/distribution`, {
      method: "POST",
      body: JSON.stringify({ listingId: id, ...input }),
    });
    if (res.ok) demoStore.replaceDonation(res.data);
    return res;
  }
  await sleep(LATENCY_MS);
  const d = find(id);
  const c = d?.claims.find((x) => x.id === claimId);
  if (!d || !c) return { ok: false, error: "This donation could not be found." };
  if (c.status !== "received") return { ok: false, error: "Confirm receipt before confirming distribution." };
  if (c.distributedAt) return { ok: false, error: "Distribution was already confirmed." };
  if (!Number.isInteger(input.mealsServed) || input.mealsServed < 0 || input.mealsServed > 100_000) {
    return { ok: false, error: "Meals served must be a whole number." };
  }
  const name = ngoNameFor(c.ngoId) ?? "The organization";
  const nowIso = new Date().toISOString();
  const note = input.note?.trim().slice(0, 500) || undefined;
  return {
    ok: true,
    data: save({
      ...d,
      claims: d.claims.map((x) =>
        x.id === claimId ? { ...x, distributedMeals: input.mealsServed, distributedAt: nowIso, distributionNote: note, updatedAt: nowIso } : x,
      ),
      history: [
        ...d.history,
        event({
          type: "distributed",
          channel: "donation",
          note: `${name} served ${input.mealsServed} meals${note ? ` — ${note}` : ""}`,
          actor: name,
          quantity: input.mealsServed,
          refId: c.id,
        }),
      ],
    }),
  };
}

/** Anyone involved reports a food-safety problem; it goes straight to the admin queue. */
export async function reportSafetyIssue(
  id: string,
  input: { claimId?: string; reason: SafetyReason; details: string; reporterRole?: string },
): Promise<ServiceResult<Donation>> {
  await demoStore.readyPromise();
  if (demoStore.isRemote()) {
    const res = await apiRequest<Donation>(`/api/listings/${encodeURIComponent(id)}/safety-reports`, {
      method: "POST",
      body: JSON.stringify({ claimId: input.claimId, reason: input.reason, details: input.details }),
    });
    if (res.ok) demoStore.replaceDonation(res.data);
    return res;
  }
  await sleep(LATENCY_MS);
  const d = find(id);
  if (!d) return { ok: false, error: "This listing could not be found." };
  if (input.claimId && !d.claims.some((c) => c.id === input.claimId)) return { ok: false, error: "This delivery could not be found." };
  const { profile } = demoStore.getSnapshot();
  const report: SafetyReport = {
    id: createId("sr"),
    claimId: input.claimId,
    reason: input.reason,
    details: input.details.trim().slice(0, 1000),
    reportedBy: profile.name,
    reporterRole: input.reporterRole ?? "business",
    createdAt: new Date().toISOString(),
  };
  return {
    ok: true,
    data: save({
      ...d,
      safetyReports: [...(d.safetyReports ?? []), report],
      history: [
        ...d.history,
        event({ type: "safety_reported", channel: "donation", note: `Safety issue reported: ${SAFETY_REASON_LABEL[report.reason]}`, actor: profile.name, refId: report.id }),
      ],
    }),
  };
}

/** Admin closes an escalation case with a note. */
export async function resolveCase(
  id: string,
  input: { caseId: string; action: CaseResolution["action"]; note: string },
): Promise<ServiceResult<Donation>> {
  await demoStore.readyPromise();
  if (demoStore.isRemote()) {
    const res = await apiRequest<Donation>(`/api/listings/${encodeURIComponent(id)}/cases`, { method: "POST", body: JSON.stringify(input) });
    if (res.ok) demoStore.replaceDonation(res.data);
    return res;
  }
  await sleep(LATENCY_MS);
  const d = find(id);
  if (!d) return { ok: false, error: "This listing could not be found." };
  if ((d.caseResolutions ?? []).some((r) => r.caseId === input.caseId)) return { ok: false, error: "This case is already closed." };
  const { profile } = demoStore.getSnapshot();
  const resolution: CaseResolution = {
    caseId: input.caseId,
    action: input.action,
    note: input.note.trim().slice(0, 500),
    actor: profile.name,
    at: new Date().toISOString(),
  };
  return {
    ok: true,
    data: save({
      ...d,
      caseResolutions: [...(d.caseResolutions ?? []), resolution],
      history: [
        ...d.history,
        event({ type: "case_resolved", channel: "batch", note: `Case ${input.action}: ${resolution.note || "no note"}`, actor: profile.name, refId: input.caseId }),
      ],
    }),
  };
}

export async function resetDemoData(): Promise<ServiceResult<void>> {
  await demoStore.readyPromise();
  if (demoStore.isRemote()) {
    const res = await apiRequest<{
      donations: Donation[];
      ngos: import("../types").NGO[];
      profile: import("../types").DemoProfile;
      preferences: import("../types").Preferences;
      readNotificationIds: string[];
      revision?: string;
    }>("/api/demo/reset", { method: "POST" });
    if (!res.ok) return res;
    demoStore.setServerSnapshot(res.data, { broadcast: true });
    return { ok: true, data: undefined };
  }
  demoStore.reset();
  return { ok: true, data: undefined };
}
