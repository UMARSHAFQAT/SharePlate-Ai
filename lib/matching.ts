/**
 * Smart-matching DEMO engine.
 *
 * A deterministic, transparent, client-side scoring function. It is NOT a
 * machine-learning model and does not call any external AI service. It exists
 * to demonstrate the planned matching experience; the `rankCandidates`
 * contract can later be served by a backend endpoint or an AI service.
 */
import { CATEGORY_META, STORAGE_META, UNIT_META, getUrgency } from "./constants";
import { getInventory } from "./inventory";
import type { Donation, MatchCandidate, MatchFactor, MatchFactorKey, NGO, UrgencyLevel } from "./types";
import { distanceKm, formatQuantity, toMeals } from "./utils";

export const MAX_RADIUS_KM = 12;
/** Average urban driving speed used for illustrative ETAs. */
const AVG_SPEED_KMH = 18;
/** Extra coordination time when an organization relies on volunteer drivers. */
const NO_VEHICLE_PENALTY_MIN = 20;

export type MatchWeights = Record<MatchFactorKey, number>;

export const BASE_WEIGHTS: MatchWeights = { category: 0.35, capacity: 0.25, distance: 0.25, urgency: 0.15 };
export const URGENT_WEIGHTS: MatchWeights = { category: 0.3, capacity: 0.2, distance: 0.3, urgency: 0.2 };

export function weightsFor(urgency: UrgencyLevel): MatchWeights {
  return urgency === "critical" || urgency === "high" ? URGENT_WEIGHTS : BASE_WEIGHTS;
}

const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));

export interface RankOptions {
  now?: number;
  /** Meals already committed per NGO from active claims in the current session. */
  activeLoad?: Record<string, number>;
  /** Donation units to match. Defaults to the batch's open donation allocation — never the whole batch. */
  quantity?: number;
  /** NGOs that already declined this batch; they are shown but not recommended. */
  declinedNgoIds?: string[];
}

/** Units of the batch's donation allocation still open for matching. */
export function matchableQuantity(donation: Donation) {
  return getInventory(donation).donationAvailable;
}

export function scoreCandidate(donation: Donation, ngo: NGO, options: RankOptions = {}): MatchCandidate {
  const now = options.now ?? Date.now();
  const urgency = getUrgency(donation.expiresAt, now);
  const weights = weightsFor(urgency);
  const quantity = Math.max(0, options.quantity ?? matchableQuantity(donation));
  const meals = Math.max(1, toMeals(quantity, donation.unit));
  const unitLabel = formatQuantity(quantity, donation.unit);
  const declined = options.declinedNgoIds?.includes(ngo.id) ?? false;
  const category = CATEGORY_META[donation.category].label;
  const storage = STORAGE_META[donation.storage];

  // 1. Food compatibility — category acceptance + cold-chain handling.
  const accepts = ngo.acceptedCategories.includes(donation.category);
  const coldOk = !storage.needsColdChain || ngo.coldStorage;
  const categoryScore = accepts ? (coldOk ? 1 : 0.45) : 0;

  // 2. Capacity — remaining meals the organization can absorb today.
  const load = ngo.committedMeals + (options.activeLoad?.[ngo.id] ?? 0);
  const remaining = Math.max(0, ngo.dailyCapacityMeals - load);
  const capacityScore = clamp(remaining / meals);
  // How many units of the donation allocation this NGO can take today.
  const acceptableQuantity = accepts ? Math.min(quantity, Math.floor(remaining / UNIT_META[donation.unit].mealsPerUnit)) : 0;

  // 3. Distance — straight-line distance between demo coordinates.
  const km = distanceKm(donation.pickup, ngo);
  const distanceScore = clamp(1 - km / MAX_RADIUS_KM);

  // 4. Urgency fit — can they realistically arrive well before expiry?
  const travelMin = (km / AVG_SPEED_KMH) * 60;
  const eta = Math.round(ngo.responseMinutes + travelMin + (ngo.hasVehicle ? 0 : NO_VEHICLE_PENALTY_MIN));
  const minutesLeft = (new Date(donation.expiresAt).getTime() - now) / 6e4;
  const slack = minutesLeft - eta;
  const urgencyScore = minutesLeft <= 0 || slack <= 0 ? 0 : clamp(Math.sqrt(slack / minutesLeft));

  const factors: MatchFactor[] = [
    {
      key: "category",
      label: "Food compatibility",
      score: categoryScore,
      weight: weights.category,
      detail: !accepts
        ? `Does not accept ${category.toLowerCase()}`
        : coldOk
          ? `Accepts ${category.toLowerCase()}${storage.needsColdChain ? " · has cold storage" : ""}`
          : `Accepts ${category.toLowerCase()} but has no cold storage`,
    },
    {
      key: "capacity",
      label: "Capacity",
      score: capacityScore,
      weight: weights.capacity,
      detail:
        remaining === 0
          ? "At full capacity today"
          : remaining >= meals
            ? `${remaining} meals of room · can take all ${unitLabel}`
            : `Can take ${formatQuantity(acceptableQuantity, donation.unit)} of ${unitLabel}`,
    },
    {
      key: "distance",
      label: "Distance",
      score: distanceScore,
      weight: weights.distance,
      detail: `${km.toFixed(1)} km straight-line (illustrative)`,
    },
    {
      key: "urgency",
      label: "Urgency fit",
      score: urgencyScore,
      weight: weights.urgency,
      detail:
        minutesLeft <= 0
          ? "Donation has expired"
          : slack <= 0
            ? `ETA ~${eta} min exceeds time remaining`
            : `ETA ~${eta} min · ${Math.round(slack)} min to spare`,
    },
  ];

  const raw = factors.reduce((sum, f) => sum + f.score * f.weight, 0);
  const eligible = accepts && acceptableQuantity >= 1 && urgencyScore > 0 && !declined && quantity > 0;

  const strengths: string[] = [];
  const concerns: string[] = [];
  if (accepts) strengths.push(`Regularly accepts ${category.toLowerCase()}`);
  else concerns.push(`Does not list ${category.toLowerCase()} as an accepted category`);
  if (storage.needsColdChain && ngo.coldStorage) strengths.push("Cold storage on site for chilled items");
  if (storage.needsColdChain && !ngo.coldStorage) concerns.push("No cold storage — food must be distributed on arrival");
  if (declined) concerns.unshift("Declined an offer for this batch earlier");
  if (remaining >= meals) strengths.push(`Capacity for the full donation portion (${unitLabel})`);
  else if (acceptableQuantity > 0) concerns.push(`Can take ${formatQuantity(acceptableQuantity, donation.unit)} of the ${unitLabel} — the rest needs another NGO`);
  else if (remaining > 0) concerns.push("Not enough capacity left for even one unit today");
  else concerns.push("No remaining capacity today");
  if (km <= 3) strengths.push(`Very close — ${km.toFixed(1)} km away`);
  else if (km > 8) concerns.push(`Further away (${km.toFixed(1)} km)`);
  if (ngo.hasVehicle) strengths.push("Has its own pickup vehicle");
  if (slack > 0 && (urgency === "critical" || urgency === "high")) strengths.push(`Can arrive in ~${eta} min, before expiry`);
  if (slack <= 0 && minutesLeft > 0) concerns.push("Unlikely to arrive before the food expires");
  if (ngo.verification.status !== "verified") concerns.push("Demo verification not yet complete");

  const top = [...factors].sort((a, b) => b.score * b.weight - a.score * a.weight)[0];
  const summary = eligible
    ? `Strongest on ${top.label.toLowerCase()}: ${top.detail.charAt(0).toLowerCase()}${top.detail.slice(1)}.`
    : `Not recommended: ${concerns[0]?.toLowerCase() ?? "requirements not met"}.`;

  return {
    ngo,
    score: Math.round(raw * 100),
    distanceKm: Math.round(km * 10) / 10,
    etaMinutes: eta,
    remainingCapacityMeals: remaining,
    acceptableQuantity: Math.max(0, acceptableQuantity),
    eligible,
    factors,
    explanation: { summary, strengths, concerns },
  };
}

/** Ranks NGOs for a donation: eligible candidates first, then by score. */
export function rankCandidates(donation: Donation, ngos: NGO[], options: RankOptions = {}): MatchCandidate[] {
  return ngos
    .map((ngo) => scoreCandidate(donation, ngo, options))
    .sort((a, b) => Number(b.eligible) - Number(a.eligible) || b.score - a.score || a.distanceKm - b.distanceKm);
}
