/**
 * NGO + rescue-coordinator service. Mirrors the shape a backend exposes.
 */
import { OPEN_CLAIM } from "../constants";
import { matchableQuantity, rankCandidates } from "../matching";
import type { Donation, MatchResult, NGO, ServiceResult } from "../types";
import { sleep, toMeals } from "../utils";
import { demoStore } from "./demo-store";
import { offerDonation } from "./donations";
import { apiRequest } from "./http";

export async function getNGOs(): Promise<NGO[]> {
  await demoStore.readyPromise();
  if (demoStore.isRemote()) {
    const res = await apiRequest<NGO[]>("/api/ngos");
    if (res.ok) {
      demoStore.setServerSnapshot({ ngos: res.data });
      return res.data;
    }
  }
  return demoStore.getSnapshot().ngos;
}

export async function getNGOById(id: string): Promise<NGO | null> {
  const ngos = await getNGOs();
  return ngos.find((n) => n.id === id) ?? null;
}

/** Meals currently committed to each NGO through open claims (offered, accepted or in transit). */
export function activeLoadByNgo(donations: Donation[], excludeDonationId?: string): Record<string, number> {
  const load: Record<string, number> = {};
  for (const d of donations) {
    if (d.id === excludeDonationId) continue;
    for (const c of d.claims) {
      if (OPEN_CLAIM.includes(c.status)) load[c.ngoId] = (load[c.ngoId] ?? 0) + toMeals(c.quantity, d.unit);
    }
  }
  return load;
}

/** NGOs that declined an offer for this batch. */
export function declinedNgoIds(donation: Donation) {
  return donation.claims.filter((c) => c.status === "declined").map((c) => c.ngoId);
}

/**
 * Ranks candidate NGOs for the open DONATION portion of a batch (never the sale
 * portion). Calls `/api/listings/:id/matches` when connected to Supabase.
 */
export async function getMatchCandidates(donationId: string): Promise<ServiceResult<MatchResult>> {
  await demoStore.readyPromise();
  if (demoStore.isRemote()) {
    return apiRequest<MatchResult>(`/api/listings/${encodeURIComponent(donationId)}/matches`);
  }

  await sleep(900);
  const { donations, ngos } = demoStore.getSnapshot();
  const donation = donations.find((d) => d.id === donationId);
  if (!donation) return { ok: false, error: "Listing not found." };
  const quantity = matchableQuantity(donation);
  if (quantity <= 0) return { ok: false, error: "This batch has no open donation quantity to match." };
  const busy = donation.claims.filter((c) => OPEN_CLAIM.includes(c.status)).map((c) => c.ngoId);
  return {
    ok: true,
    data: {
      donationId,
      quantity,
      candidates: rankCandidates(
        donation,
        ngos.filter((n) => !busy.includes(n.id)),
        { activeLoad: activeLoadByNgo(donations, donationId), quantity, declinedNgoIds: declinedNgoIds(donation) },
      ),
      computedAt: new Date().toISOString(),
      engine: "local-demo-scoring",
    },
  };
}

/** Sends a donation offer to the recommended NGO; the NGO then accepts or declines. */
export async function confirmMatch(donationId: string, ngoId: string, quantity: number, score: number) {
  await demoStore.readyPromise();
  if (demoStore.isRemote()) {
    const res = await apiRequest<Donation>(`/api/listings/${encodeURIComponent(donationId)}/matches/confirm`, {
      method: "POST",
      body: JSON.stringify({ ngoId, quantity, score }),
    });
    if (res.ok) demoStore.replaceDonation(res.data);
    return res;
  }
  return offerDonation(donationId, ngoId, quantity, score);
}
