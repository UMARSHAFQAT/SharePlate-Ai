import type {
  ClaimStatus,
  DonorType,
  ListingMode,
  ListingStatus,
  ReservationStatus,
  FoodCategory,
  NGO,
  QuantityUnit,
  StorageRequirement,
  UrgencyLevel,
} from "./types";

/* ------------------------------------------------------------------ */
/* Status definitions & transition rules (single source of truth)      */
/* ------------------------------------------------------------------ */

export interface StatusMeta {
  label: string;
  description: string;
  /** Tailwind classes for the badge. Always paired with an icon + text. */
  badge: string;
  dot: string;
  /** Hex colour for charts. */
  chart: string;
}

/** NGO donation workflow: Available → Accepted → Pickup Confirmed → Received. */
export const CLAIM_FLOW: ClaimStatus[] = ["accepted", "picked_up", "received"];

export const CLAIM_META: Record<ClaimStatus, StatusMeta> = {
  offered: {
    label: "Awaiting NGO",
    description: "Offered to the organization — waiting for them to accept or decline.",
    badge: "bg-warning-soft text-warning-ink ring-warning/30",
    dot: "bg-warning",
    chart: "#E9A23B",
  },
  accepted: {
    label: "Accepted",
    description: "The organization accepted and is arranging collection. Not complete yet.",
    badge: "bg-sky-50 text-sky-800 ring-sky-600/20",
    dot: "bg-sky-500",
    chart: "#0EA5E9",
  },
  picked_up: {
    label: "Pickup Confirmed",
    description: "Collected from the business and on its way.",
    badge: "bg-violet-50 text-violet-800 ring-violet-600/20",
    dot: "bg-violet-500",
    chart: "#8B5CF6",
  },
  received: {
    label: "Received",
    description: "The organization confirmed receipt and quantity.",
    badge: "bg-forest text-lime ring-forest/10",
    dot: "bg-lime",
    chart: "#123D32",
  },
  declined: {
    label: "Declined",
    description: "The organization declined this offer. The quantity returned to the donation pool.",
    badge: "bg-stone-100 text-stone-600 ring-stone-500/20",
    dot: "bg-stone-400",
    chart: "#A8A29E",
  },
  released: {
    label: "Released",
    description: "The claim was released before pickup. The quantity returned to the donation pool.",
    badge: "bg-stone-100 text-stone-600 ring-stone-500/20",
    dot: "bg-stone-400",
    chart: "#D6D3D1",
  },
};

/** Allowed claim transitions. Anything not listed is rejected by the service layer. */
export const CLAIM_TRANSITIONS: Record<ClaimStatus, ClaimStatus[]> = {
  offered: ["accepted", "declined"],
  accepted: ["picked_up", "released"],
  picked_up: ["received"],
  received: [],
  declined: [],
  released: [],
};

export function canTransitionClaim(from: ClaimStatus, to: ClaimStatus): boolean {
  return CLAIM_TRANSITIONS[from].includes(to);
}

/** Claims that still hold quantity out of the donation pool and await handover. */
export const OPEN_CLAIM: ClaimStatus[] = ["offered", "accepted", "picked_up"];
/** Claims that count against the donation allocation. */
export const ACTIVE_CLAIM: ClaimStatus[] = ["offered", "accepted", "picked_up", "received"];

export const RESERVATION_META: Record<ReservationStatus, StatusMeta> = {
  reserved: {
    label: "Reserved",
    description: "Held for the customer until pickup. Not counted as revenue yet.",
    badge: "bg-sky-50 text-sky-800 ring-sky-600/20",
    dot: "bg-sky-500",
    chart: "#0EA5E9",
  },
  completed: {
    label: "Collected",
    description: "Picked up and paid at the counter — counted as completed revenue.",
    badge: "bg-forest text-lime ring-forest/10",
    dot: "bg-lime",
    chart: "#123D32",
  },
  cancelled: {
    label: "Cancelled",
    description: "Reservation cancelled — portions returned to sale inventory.",
    badge: "bg-stone-100 text-stone-600 ring-stone-500/20",
    dot: "bg-stone-400",
    chart: "#A8A29E",
  },
};

export const LISTING_STATUS_META: Record<ListingStatus, StatusMeta> = {
  draft: {
    label: "Draft",
    description: "Saved but not published. Customers and NGOs can't see it yet.",
    badge: "bg-stone-100 text-stone-700 ring-stone-500/20",
    dot: "bg-stone-400",
    chart: "#D6D3D1",
  },
  available: {
    label: "Available",
    description: "Published with nothing reserved or claimed yet.",
    badge: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
    dot: "bg-emerald-500",
    chart: "#16845B",
  },
  partially_reserved: {
    label: "Partially Reserved",
    description: "Some portions are reserved by customers or claimed by NGOs; the rest is still available.",
    badge: "bg-sky-50 text-sky-800 ring-sky-600/20",
    dot: "bg-sky-500",
    chart: "#0EA5E9",
  },
  fully_reserved: {
    label: "Fully Reserved",
    description: "Every portion is reserved or claimed and waiting for handover.",
    badge: "bg-indigo-50 text-indigo-800 ring-indigo-600/20",
    dot: "bg-indigo-500",
    chart: "#6366F1",
  },
  donation_pending: {
    label: "Donation Pending",
    description: "Nothing left to allocate — waiting on an NGO response or collection.",
    badge: "bg-warning-soft text-warning-ink ring-warning/30",
    dot: "bg-warning",
    chart: "#E9A23B",
  },
  partially_completed: {
    label: "Partially Completed",
    description: "Some portions have been handed over; others are still open or went unclaimed.",
    badge: "bg-violet-50 text-violet-800 ring-violet-600/20",
    dot: "bg-violet-500",
    chart: "#8B5CF6",
  },
  completed: {
    label: "Completed",
    description: "Every allocated portion was collected by a customer or received by an NGO.",
    badge: "bg-forest text-lime ring-forest/10",
    dot: "bg-lime",
    chart: "#123D32",
  },
  expired: {
    label: "Expired",
    description: "Passed its safe collection time with nothing handed over.",
    badge: "bg-danger-soft text-danger-ink ring-danger/25",
    dot: "bg-danger",
    chart: "#D95C52",
  },
  cancelled: {
    label: "Cancelled",
    description: "Withdrawn by the business. Open reservations and claims were released.",
    badge: "bg-stone-100 text-stone-600 ring-stone-500/20",
    dot: "bg-stone-400",
    chart: "#A8A29E",
  },
};

export const LISTING_STATUSES = Object.keys(LISTING_STATUS_META) as ListingStatus[];

/* ------------------------------------------------------------------ */
/* Listing modes                                                       */
/* ------------------------------------------------------------------ */

export const MODE_META: Record<ListingMode, { label: string; short: string; description: string; badge: string }> = {
  sell: {
    label: "Sell",
    short: "Sale",
    description: "Sell surplus to customers at a discount.",
    badge: "bg-tangerine-soft text-tangerine-dark ring-tangerine/30",
  },
  donate: {
    label: "Donate",
    short: "Donation",
    description: "Give eligible surplus to NGOs for free.",
    badge: "bg-mint text-emerald-dark ring-emerald/25",
  },
  split: {
    label: "Split",
    short: "Split",
    description: "Divide one batch between sale and donation.",
    badge: "bg-coral-soft text-coral-dark ring-coral/25",
  },
};

export const LISTING_MODES = Object.keys(MODE_META) as ListingMode[];

/** Solid accent per mode, used for big colour blocks (cards, selectors, landing). */
export const MODE_TONE: Record<ListingMode, { solid: string; soft: string; text: string }> = {
  sell: { solid: "bg-tangerine", soft: "bg-tangerine-soft", text: "text-tangerine-dark" },
  donate: { solid: "bg-emerald", soft: "bg-mint", text: "text-emerald-dark" },
  split: { solid: "bg-coral", soft: "bg-coral-soft", text: "text-coral-dark" },
};

/** Channel colours used in allocation bars and charts. */
export const CHANNEL_COLORS = {
  sale: "#FF8A1F",
  saleReserved: "#FFC27F",
  donation: "#0F9A5A",
  donationClaimed: "#7DD3A8",
  handedOver: "#0F3D2E",
  unallocated: "#E5E9E2",
} as const;

/* ------------------------------------------------------------------ */
/* Money (demo)                                                        */
/* ------------------------------------------------------------------ */

export const CURRENCY = "PKR";
/** Proposed example commission for the demo — not an established commercial rate. */
export const DEFAULT_COMMISSION_RATE = 0.1;
export const COMMISSION_OPTIONS = [0.05, 0.08, 0.1, 0.12, 0.15];
/** Per-order cap so one customer can't hold a whole batch in the demo. */
export const MAX_RESERVATION_PER_ORDER = 10;
/** Surplus is collected straight away: an order holds its portions this long, then they go back on sale. */
export const PICKUP_HOLD_MINUTES = 45;

/* ------------------------------------------------------------------ */
/* Food categories                                                     */
/* ------------------------------------------------------------------ */

export interface CategoryMeta {
  label: string;
  short: string;
  /** Artwork tints for the generated food placeholder. */
  from: string;
  to: string;
  ink: string;
  chart: string;
}

export const CATEGORY_META: Record<FoodCategory, CategoryMeta> = {
  prepared_meals: { label: "Prepared Meals", short: "Meals", from: "#F4E3C8", to: "#E9C79A", ink: "#7A4B17", chart: "#123D32" },
  bakery: { label: "Bakery & Bread", short: "Bakery", from: "#F6E7D2", to: "#EBCB9F", ink: "#80531F", chart: "#16845B" },
  produce: { label: "Fresh Produce", short: "Produce", from: "#E4F1D2", to: "#C4E09F", ink: "#3F6417", chart: "#7DBE3C" },
  dairy: { label: "Dairy & Eggs", short: "Dairy", from: "#EAF0F2", to: "#CFDDE3", ink: "#365564", chart: "#5E8FA3" },
  pantry: { label: "Pantry Staples", short: "Pantry", from: "#F1EADF", to: "#DCCDB6", ink: "#5F4C31", chart: "#B59466" },
  beverages: { label: "Beverages", short: "Drinks", from: "#F7E6E1", to: "#EDC5B9", ink: "#7D3B2A", chart: "#E9A23B" },
};

export const FOOD_CATEGORIES = Object.keys(CATEGORY_META) as FoodCategory[];

/** Local fallback photo per category (free Unsplash photos, see public/food/CREDITS.md). */
export const CATEGORY_PHOTO: Record<FoodCategory, string> = {
  prepared_meals: "/food/cat-prepared_meals.jpg",
  bakery: "/food/cat-bakery.jpg",
  produce: "/food/cat-produce.jpg",
  dairy: "/food/cat-dairy.jpg",
  pantry: "/food/cat-pantry.jpg",
  beverages: "/food/cat-beverages.jpg",
};

/* ------------------------------------------------------------------ */
/* Units, storage, donors                                              */
/* ------------------------------------------------------------------ */

export const UNIT_META: Record<QuantityUnit, { label: string; singular: string; mealsPerUnit: number }> = {
  meals: { label: "Meals", singular: "meal", mealsPerUnit: 1 },
  portions: { label: "Portions", singular: "portion", mealsPerUnit: 1 },
  kg: { label: "Kilograms", singular: "kg", mealsPerUnit: 2.4 },
  trays: { label: "Trays", singular: "tray", mealsPerUnit: 10 },
  items: { label: "Items", singular: "item", mealsPerUnit: 0.5 },
};

export const QUANTITY_UNITS = Object.keys(UNIT_META) as QuantityUnit[];

/** Planning estimate used across the demo: one meal ≈ 0.42 kg of food. */
export const KG_PER_MEAL = 0.42;

export const STORAGE_META: Record<StorageRequirement, { label: string; description: string; needsColdChain: boolean }> = {
  ambient: { label: "Room temperature", description: "Shelf-stable, keep dry", needsColdChain: false },
  refrigerated: { label: "Refrigerated", description: "Keep between 1–5 °C", needsColdChain: true },
  frozen: { label: "Frozen", description: "Keep at −18 °C or below", needsColdChain: true },
  hot: { label: "Hot holding", description: "Keep above 63 °C, serve quickly", needsColdChain: false },
};

export const STORAGE_OPTIONS = Object.keys(STORAGE_META) as StorageRequirement[];

export const DONOR_TYPE_LABEL: Record<DonorType, string> = {
  restaurant: "Restaurant",
  bakery: "Bakery",
  caterer: "Caterer",
  grocer: "Grocer",
  hotel: "Hotel",
  cafe: "Café",
  wedding_hall: "Wedding hall",
  event_organizer: "Event organizer",
};

export const NGO_TYPE_LABEL: Record<NGO["type"], string> = {
  food_bank: "Food bank",
  shelter: "Shelter",
  community_kitchen: "Community kitchen",
  youth_program: "Youth program",
  mutual_aid: "Mutual aid network",
  senior_services: "Senior services",
};

/* ------------------------------------------------------------------ */
/* Urgency                                                             */
/* ------------------------------------------------------------------ */

export const URGENCY_META: Record<UrgencyLevel, { label: string; badge: string; rank: number }> = {
  expired: { label: "Expired", badge: "bg-danger-soft text-danger-ink ring-danger/25", rank: 0 },
  critical: { label: "Under 3h", badge: "bg-danger-soft text-danger-ink ring-danger/25", rank: 1 },
  high: { label: "Today", badge: "bg-warning-soft text-warning-ink ring-warning/30", rank: 2 },
  medium: { label: "Within 24h", badge: "bg-stone-100 text-stone-700 ring-stone-500/15", rank: 3 },
  low: { label: "Flexible", badge: "bg-stone-100 text-stone-600 ring-stone-500/15", rank: 4 },
};

export function getUrgency(expiresAt: string, now: number = Date.now()): UrgencyLevel {
  const hours = (new Date(expiresAt).getTime() - now) / 36e5;
  if (hours <= 0) return "expired";
  if (hours < 3) return "critical";
  if (hours < 8) return "high";
  if (hours < 24) return "medium";
  return "low";
}

export const STORAGE_KEY = "shareplate-demo-state";
export const STATE_VERSION = 5;
