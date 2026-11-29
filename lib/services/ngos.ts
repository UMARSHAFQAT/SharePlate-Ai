/**
 * NGO + rescue-coordinator service. Mirrors the shape a backend exposes.
 */
import { type AiMatchReview, applyAiReview, buildAiMatchRequest } from "../ai-review";
import { OPEN_CLAIM } from "../constants";
import { matchableQuantity, rankCandidates } from "../matching";
import type { CreateNgoInput, Donation, MatchResult, NGO, ServiceResult, VerificationStatus } from "../types";
import { initials, sleep, toMeals } from "../utils";
import { demoStore } from "./demo-store";
import { getDonationById, offerDonation } from "./donations";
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

const NGO_ACCENTS = ["#16845B", "#123D32", "#7A4B17", "#5E8FA3", "#B59466", "#E9A23B", "#D95C52"];

export async function createNGO(input: CreateNgoInput): Promise<ServiceResult<NGO>> {
  await demoStore.readyPromise();
  if (demoStore.isRemote()) {
    const res = await apiRequest<NGO>("/api/ngos", {
      method: "POST",
      body: JSON.stringify(input),
    });
    if (res.ok) demoStore.addNgo(res.data);
    return res;
  }

  await sleep(450);
  const { profile } = demoStore.getSnapshot();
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
  const latOffset = (((Math.abs(hash) % 9) - 4) * 0.008) || 0.012;
  const lngOffset = ((((Math.abs(hash) >> 3) % 9) - 4) * 0.008) || -0.012;
  const status: VerificationStatus = input.verificationStatus ?? "pending";

  const ngo: NGO = {
    id,
    name: input.name.trim(),
    initials: initials(input.name) || "NG",
    type: input.type,
    area: input.area.trim(),
    address: input.address.trim(),
    lat: org.lat + latOffset,
    lng: org.lng + lngOffset,
    mission: input.mission.trim(),
    acceptedCategories: input.acceptedCategories,
    dailyCapacityMeals: input.dailyCapacityMeals,
    committedMeals: 0,
    coldStorage: input.coldStorage,
    hasVehicle: input.hasVehicle,
    responseMinutes: input.responseMinutes,
    verification: {
      status,
      reviewedOn: status === "verified" ? new Date().toISOString().slice(0, 10) : undefined,
      note: status === "verified" ? "Verified in demo." : status === "pending" ? "Added via directory — review pending." : "Not yet reviewed.",
    },
    contact: {
      name: input.contactName.trim(),
      email: input.contactEmail.trim(),
      phone: input.contactPhone.trim(),
    },
    peopleServedWeekly: input.peopleServedWeekly,
    hours: input.hours.trim(),
    accent: NGO_ACCENTS[Math.abs(hash) % NGO_ACCENTS.length],
  };

  demoStore.addNgo(ngo);
  return { ok: true, data: ngo };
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
  const formula = await getFormulaMatches(donationId);
  if (!formula.ok) return formula;
  const donation = demoStore.getSnapshot().donations.find((d) => d.id === donationId) ?? (await getDonationById(donationId));
  if (!donation) return formula;
  return { ok: true, data: await refineWithAi(donation, formula.data) };
}

/**
 * AI layer: sends the formula ranking to `/api/ai/matches` (Gemini). On any
 * failure the formula ranking is returned unchanged, with the reason attached.
 */
async function refineWithAi(donation: Donation, result: MatchResult): Promise<MatchResult> {
  if (!result.candidates.some((c) => c.eligible)) return result;
  const res = await apiRequest<{ review: AiMatchReview | null; reason: string | null }>("/api/ai/matches", {
    method: "POST",
    body: JSON.stringify(buildAiMatchRequest(donation, result)),
  });
  if (!res.ok) return { ...result, aiFallbackReason: "AI service unavailable — showing the formula ranking." };
  if (!res.data.review) return { ...result, aiFallbackReason: res.data.reason ?? undefined };
  return applyAiReview(result, res.data.review);
}

async function getFormulaMatches(donationId: string): Promise<ServiceResult<MatchResult>> {
  await demoStore.readyPromise();
  if (demoStore.isRemote()) {
    return apiRequest<MatchResult>(`/api/listings/${encodeURIComponent(donationId)}/matches`);
  }

  await sleep(400);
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
