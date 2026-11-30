/**
 * Contract between the matching UI and the AI Rescue Coordinator route
 * (`POST /api/ai/matches`), plus the pure merge step that applies the AI's
 * review to the deterministic ranking.
 *
 * Guardrails: the AI may only re-order ELIGIBLE candidates and add rationale.
 * It never changes scores, eligibility, capacity or quantities — those stay
 * with the transparent formula in `lib/matching.ts`.
 */
import { z } from "zod";
import { CATEGORY_META, STORAGE_META, getUrgency } from "./constants";
import type { Donation, MatchResult } from "./types";
import { formatQuantity } from "./utils";

export const aiMatchRequestSchema = z.object({
  donation: z.object({
    title: z.string().max(200),
    category: z.string().max(60),
    description: z.string().max(1200),
    storage: z.string().max(80),
    urgency: z.string().max(20),
    minutesToExpiry: z.number(),
    /** Human wording of the time left, e.g. "about 2 hours 25 minutes". */
    timeToExpiry: z.string().max(60).optional(),
    quantityLabel: z.string().max(60),
    pickupArea: z.string().max(120),
    donorName: z.string().max(120),
  }),
  candidates: z
    .array(
      z.object({
        ngoId: z.string().max(80),
        name: z.string().max(160),
        type: z.string().max(60),
        mission: z.string().max(600),
        score: z.number(),
        eligible: z.boolean(),
        distanceKm: z.number(),
        etaMinutes: z.number(),
        canTake: z.string().max(60),
        remainingCapacityMeals: z.number(),
        coldStorage: z.boolean(),
        hasVehicle: z.boolean(),
        verified: z.boolean(),
        peopleServedWeekly: z.number(),
        strengths: z.array(z.string().max(200)).max(10),
        concerns: z.array(z.string().max(200)).max(10),
      }),
    )
    .min(1)
    .max(25),
});

export type AiMatchRequest = z.infer<typeof aiMatchRequestSchema>;

export interface AiMatchReview {
  model: string;
  headline: string;
  pickupTips: string[];
  /** Eligible NGO ids, best first, each with a short rationale. */
  ranking: { ngoId: string; rationale: string }[];
}

/** "about 2 hours 25 minutes" / "45 minutes": what the AI should say instead of "145 minutes". */
function humanDuration(minutes: number) {
  if (minutes <= 0) return "already expired";
  if (minutes < 60) return `${minutes} minutes`;
  const h = Math.floor(minutes / 60);
  const m = Math.round((minutes % 60) / 5) * 5;
  const hours = `${h} hour${h === 1 ? "" : "s"}`;
  return m === 0 || m === 60 ? `about ${m === 60 ? h + 1 : h} hour${(m === 60 ? h + 1 : h) === 1 ? "" : "s"}` : `about ${hours} ${m} minutes`;
}

/** Builds the compact, privacy-light payload the AI route needs (no contact details). */
export function buildAiMatchRequest(donation: Donation, result: MatchResult, now = Date.now()): AiMatchRequest {
  return {
    donation: {
      title: donation.title,
      category: CATEGORY_META[donation.category].label,
      description: donation.description.slice(0, 1200),
      storage: STORAGE_META[donation.storage].label,
      urgency: getUrgency(donation.expiresAt, now),
      minutesToExpiry: Math.round((new Date(donation.expiresAt).getTime() - now) / 6e4),
      timeToExpiry: humanDuration(Math.round((new Date(donation.expiresAt).getTime() - now) / 6e4)),
      quantityLabel: formatQuantity(result.quantity, donation.unit),
      pickupArea: donation.pickup.area,
      donorName: donation.donor.name,
    },
    candidates: result.candidates.slice(0, 25).map((c) => ({
      ngoId: c.ngo.id,
      name: c.ngo.name,
      type: c.ngo.type,
      mission: c.ngo.mission.slice(0, 600),
      score: c.score,
      eligible: c.eligible,
      distanceKm: c.distanceKm,
      etaMinutes: c.etaMinutes,
      canTake: formatQuantity(c.acceptableQuantity, donation.unit),
      remainingCapacityMeals: c.remainingCapacityMeals,
      coldStorage: c.ngo.coldStorage,
      hasVehicle: c.ngo.hasVehicle,
      verified: c.ngo.verification.status === "verified",
      peopleServedWeekly: c.ngo.peopleServedWeekly,
      strengths: c.explanation.strengths.slice(0, 10),
      concerns: c.explanation.concerns.slice(0, 10),
    })),
  };
}

/**
 * Applies an AI review to a formula ranking. Eligible candidates follow the AI's
 * order (unknown ids ignored, omitted ones appended in formula order);
 * ineligible candidates always stay below, untouched.
 */
export function applyAiReview(result: MatchResult, review: AiMatchReview): MatchResult {
  const formulaRank = new Map(result.candidates.map((c, i) => [c.ngo.id, i + 1]));
  const rationale = new Map(review.ranking.map((r) => [r.ngoId, r.rationale]));
  const eligible = result.candidates.filter((c) => c.eligible);
  const ineligible = result.candidates.filter((c) => !c.eligible);

  const byId = new Map(eligible.map((c) => [c.ngo.id, c]));
  const ordered = [];
  const seen = new Set<string>();
  for (const r of review.ranking) {
    const c = byId.get(r.ngoId);
    if (c && !seen.has(r.ngoId)) {
      ordered.push(c);
      seen.add(r.ngoId);
    }
  }
  for (const c of eligible) if (!seen.has(c.ngo.id)) ordered.push(c);

  const candidates = [...ordered, ...ineligible].map((c) => {
    const note = rationale.get(c.ngo.id);
    return note ? { ...c, ai: { rationale: note, formulaRank: formulaRank.get(c.ngo.id)! } } : c;
  });
  const reordered = ordered.some((c, i) => c.ngo.id !== eligible[i]?.ngo.id);

  return {
    ...result,
    candidates,
    engine: "ai-refined",
    ai: { model: review.model, headline: review.headline, pickupTips: review.pickupTips, reordered },
    aiFallbackReason: undefined,
  };
}
