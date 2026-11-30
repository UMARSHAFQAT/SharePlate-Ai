/**
 * Domain contracts for SharePlate AI.
 *
 * These types are deliberately independent of the mock implementation so the
 * demo store can later be swapped for Next.js API routes / Supabase without
 * touching UI components.
 */

/**
 * One surplus batch can be split between two channels:
 *  - sell:   discounted sale to customers
 *  - donate: free allocation to verified (demo) NGOs
 *  - split:  part sale, part donation, from the same shared inventory
 */
export type ListingMode = "sell" | "donate" | "split";

/** Batch-level status, derived from the batch's sale reservations and NGO handovers. */
export type ListingStatus =
  | "draft"
  | "available"
  | "partially_reserved"
  | "fully_reserved"
  | "donation_pending"
  | "partially_completed"
  | "completed"
  | "expired"
  | "cancelled";

/** NGO donation workflow for one claim on a batch's donation allocation. */
export type ClaimStatus = "offered" | "accepted" | "picked_up" | "received" | "declined" | "released";

/** Customer reservation of discounted sale portions (no payment is taken in the demo). */
export type ReservationStatus = "reserved" | "completed" | "cancelled";

/** @deprecated kept as an alias so older imports keep compiling. */
export type DonationStatus = ClaimStatus;

export type FoodCategory =
  | "prepared_meals"
  | "bakery"
  | "produce"
  | "dairy"
  | "pantry"
  | "beverages";

export type QuantityUnit = "meals" | "portions" | "kg" | "trays" | "items";

export type StorageRequirement = "ambient" | "refrigerated" | "frozen" | "hot";

export type UrgencyLevel = "critical" | "high" | "medium" | "low" | "expired";

export type DonorType = "restaurant" | "bakery" | "caterer" | "grocer" | "hotel" | "cafe" | "wedding_hall" | "event_organizer";

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface PickupLocation extends GeoPoint {
  address: string;
  area: string;
  instructions?: string;
}

export interface DonorInfo {
  id: string;
  name: string;
  type: DonorType;
  contactName: string;
  contactPhone: string;
  contactEmail?: string;
}

export type ActivityType =
  | "listed"
  | "draft_saved"
  | "published"
  | "reserved"
  | "sale_collected"
  | "reservation_cancelled"
  | "offered"
  | "accepted"
  | "declined"
  | "picked_up"
  | "received"
  | "released"
  | "cancelled"
  | "distributed"
  | "safety_reported"
  | "case_resolved";

export type ActivityChannel = "batch" | "sale" | "donation";

/** One entry in a batch's traceable activity log. */
export interface StatusEvent {
  id: string;
  type: ActivityType;
  channel: ActivityChannel;
  at: string; // ISO timestamp
  note: string;
  actor: string;
  quantity?: number;
  /** Reservation or claim this event belongs to. */
  refId?: string;
}

export interface SalePricing {
  /** Regular price per unit, in the demo currency. */
  originalPrice: number;
  /** Discounted surplus price per unit. */
  discountedPrice: number;
  /** Latest time customers can collect reserved portions. */
  pickupDeadline: string;
}

export interface Reservation {
  id: string;
  /** Short code shown to the customer at pickup. */
  code: string;
  customerName: string;
  customerPhone?: string;
  /** Account that made the reservation, when signed in. */
  customerUserId?: string;
  quantity: number;
  /** Price per unit locked in at reservation time. */
  unitPrice: number;
  status: ReservationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface DonationClaim {
  id: string;
  ngoId: string;
  /** Units of the batch's donation allocation committed to this NGO. */
  quantity: number;
  status: ClaimStatus;
  /** Quantity the NGO confirmed on receipt (may be lower than claimed). */
  receivedQuantity?: number;
  /** Set when the claim came from the smart-matching demo. */
  matchScore?: number;
  /**
   * 6-digit one-time handover code. The business shows it at pickup and the
   * NGO enters it to confirm the food changed hands. Hidden from NGOs.
   */
  pickupCode?: string;
  /** When the handover was verified with the pickup code. */
  pickupVerifiedAt?: string;
  /** Distribution confirmation: meals actually served to people. */
  distributedMeals?: number;
  distributedAt?: string;
  distributionNote?: string;
  createdAt: string;
  updatedAt: string;
}

export type SafetyReason = "spoiled" | "temperature" | "allergen" | "packaging" | "contamination" | "other";

/** A food-safety problem reported on a batch or one of its deliveries. */
export interface SafetyReport {
  id: string;
  claimId?: string;
  reason: SafetyReason;
  details: string;
  reportedBy: string;
  reporterRole: string;
  createdAt: string;
}

/** Admin decision on an escalation case (see lib/accountability.ts). */
export interface CaseResolution {
  caseId: string;
  action: "resolved" | "dismissed";
  note: string;
  actor: string;
  at: string;
}

/**
 * A surplus food batch ("listing"). The name `Donation` is kept for backward
 * compatibility; a batch may be sold, donated, or split between both.
 */
export interface Donation {
  id: string;
  title: string;
  category: FoodCategory;
  description: string;
  mode: ListingMode;
  /** Total batch size. */
  quantity: number;
  /** Units allocated to discounted sale. */
  saleQuantity: number;
  /** Units allocated to NGO donation. */
  donationQuantity: number;
  unit: QuantityUnit;
  pricing?: SalePricing;
  preparedAt?: string;
  expiresAt: string;
  storage: StorageRequirement;
  pickup: PickupLocation;
  donor: DonorInfo;
  /** Data URL from a local upload. When absent the UI renders category artwork. */
  image?: string;
  draft?: boolean;
  cancelledAt?: string;
  /** Donor's food handling & safety declaration (required for donations). */
  safetyDeclaredAt?: string;
  reservations: Reservation[];
  claims: DonationClaim[];
  createdAt: string;
  history: StatusEvent[];
  /** True when created by (or belonging to) the signed-in demo account. */
  ownedByCurrentUser: boolean;
  /** Food-safety reports raised on this batch. */
  safetyReports?: SafetyReport[];
  /** Escalation cases on this batch that an admin closed. */
  caseResolutions?: CaseResolution[];
}

export type VerificationStatus = "verified" | "pending" | "unverified";

export interface NgoVerification {
  status: VerificationStatus;
  /** Simulated review date. Not a real-world verification. */
  reviewedOn?: string;
  note: string;
}

export interface NGO extends GeoPoint {
  id: string;
  name: string;
  initials: string;
  type: "food_bank" | "shelter" | "community_kitchen" | "youth_program" | "mutual_aid" | "senior_services";
  area: string;
  address: string;
  mission: string;
  acceptedCategories: FoodCategory[];
  /** Meals the organization can absorb per day. */
  dailyCapacityMeals: number;
  /** Meals already committed today (claimed but not yet delivered, plus baseline load). */
  committedMeals: number;
  coldStorage: boolean;
  hasVehicle: boolean;
  /** Typical time to dispatch a pickup, in minutes. */
  responseMinutes: number;
  verification: NgoVerification;
  contact: { name: string; email: string; phone: string };
  peopleServedWeekly: number;
  hours: string;
  accent: string;
}

export interface DemoProfile {
  name: string;
  role: string;
  email: string;
  phone: string;
  organization: {
    id: string;
    name: string;
    type: DonorType;
    address: string;
    area: string;
    lat: number;
    lng: number;
  };
}

export interface NotificationPreferences {
  urgentAlerts: boolean;
  statusUpdates: boolean;
  matchSuggestions: boolean;
  weeklyDigest: boolean;
}

export interface DisplayPreferences {
  reduceMotion: boolean;
  compactTables: boolean;
  use24HourTime: boolean;
}

export interface BusinessPreferences {
  /** Illustrative platform commission (0..1). A proposed example, not an established rate. */
  commissionRate: number;
}

export interface Preferences {
  notifications: NotificationPreferences;
  display: DisplayPreferences;
  business: BusinessPreferences;
}

/* ------------------------------------------------------------------ */
/* Matching                                                            */
/* ------------------------------------------------------------------ */

export type MatchFactorKey = "category" | "capacity" | "distance" | "urgency";

export interface MatchFactor {
  key: MatchFactorKey;
  label: string;
  /** 0..1 normalised score for the factor. */
  score: number;
  /** Weight applied in the final score (weights sum to 1). */
  weight: number;
  detail: string;
}

export interface MatchExplanation {
  summary: string;
  strengths: string[];
  concerns: string[];
}

export interface MatchCandidate {
  ngo: NGO;
  /** 0..100, rounded. */
  score: number;
  distanceKm: number;
  etaMinutes: number;
  remainingCapacityMeals: number;
  /** Units of the donation allocation this NGO can take today. */
  acceptableQuantity: number;
  eligible: boolean;
  factors: MatchFactor[];
  explanation: MatchExplanation;
  /** Present when the AI model reviewed this candidate. */
  ai?: { rationale: string; formulaRank: number };
}

export type MatchEngine = "local-demo-scoring" | "ai-refined";

/** What the AI layer added on top of the deterministic score. */
export interface MatchAiReview {
  model: string;
  /** One-paragraph recommendation for the business, in plain language. */
  headline: string;
  /** Practical handover advice (packaging, timing, cold chain…). */
  pickupTips: string[];
  /** True when the AI changed the order suggested by the formula. */
  reordered: boolean;
}

export interface MatchResult {
  donationId: string;
  /** Donation units the candidates were matched against (not the whole batch). */
  quantity: number;
  candidates: MatchCandidate[];
  computedAt: string;
  engine: MatchEngine;
  ai?: MatchAiReview;
  /** Why the AI layer was skipped (no key, timeout…), when it was. */
  aiFallbackReason?: string;
}

/* ------------------------------------------------------------------ */
/* Impact                                                              */
/* ------------------------------------------------------------------ */

export interface ImpactMetrics {
  mealsDonated: number;
  foodRescuedKg: number;
  completedDeliveries: number;
  activeDonations: number;
  successRate: number; // 0..1
  partnerOrganizations: number;
}

export interface WeeklyActivity {
  weekStart: string;
  label: string;
  meals: number;
  deliveries: number;
  cancelled: number;
}

export interface CategoryBreakdown {
  category: FoodCategory;
  meals: number;
  share: number;
}

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */

export interface CommercialMetrics {
  activeReservations: number;
  reservedPortions: number;
  /** Value of reservations not yet collected — NOT revenue. */
  reservedValue: number;
  completedSales: number;
  portionsSold: number;
  /** Gross value of collected (completed) sales. */
  grossCompleted: number;
  commissionRate: number;
  commission: number;
  netProceeds: number;
  cancelledReservations: number;
  /** Value at full price of portions sold, minus what customers paid. */
  customerSavings: number;
}

export interface CharityMetrics {
  allocatedForDonation: number;
  awaitingNgo: number;
  acceptedClaims: number;
  pickupsCompleted: number;
  receivedQuantity: number;
  pendingCollections: number;
  failedCollections: number;
}

export interface CreateDonationInput {
  title: string;
  category: FoodCategory;
  description: string;
  mode: ListingMode;
  quantity: number;
  saleQuantity: number;
  donationQuantity: number;
  unit: QuantityUnit;
  originalPrice?: number;
  discountedPrice?: number;
  pickupDeadline?: string;
  safetyDeclared?: boolean;
  draft?: boolean;
  preparedAt?: string;
  expiresAt: string;
  storage: StorageRequirement;
  address: string;
  area: string;
  instructions?: string;
  contactName: string;
  contactPhone: string;
  contactEmail?: string;
  image?: string;
}

export interface CreateNgoInput {
  name: string;
  type: NGO["type"];
  area: string;
  address: string;
  mission: string;
  acceptedCategories: FoodCategory[];
  dailyCapacityMeals: number;
  coldStorage: boolean;
  hasVehicle: boolean;
  responseMinutes: number;
  verificationStatus?: VerificationStatus;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  peopleServedWeekly: number;
  hours: string;
}

export type ServiceResult<T> = { ok: true; data: T } | { ok: false; error: string };
