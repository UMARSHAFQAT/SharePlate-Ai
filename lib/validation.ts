import { z } from "zod";
import { FOOD_CATEGORIES, LISTING_MODES, QUANTITY_UNITS, STORAGE_OPTIONS } from "./constants";
import type { CreateDonationInput, FoodCategory, ListingMode, QuantityUnit, StorageRequirement } from "./types";

const wholeNumber = /^\d+$/;
const money = /^\d+(\.\d{1,2})?$/;

/** Client-side validation for the listing form. Reusable server-side later. */
export const donationFormSchema = z
  .object({
    mode: z.enum(LISTING_MODES as [ListingMode, ...ListingMode[]]),
    title: z.string().trim().min(3, "Give the listing a short name (at least 3 characters).").max(80, "Keep the name under 80 characters."),
    category: z.enum(FOOD_CATEGORIES as [FoodCategory, ...FoodCategory[]], { message: "Choose a food category." }),
    description: z
      .string()
      .trim()
      .min(10, "Add a short description so customers and organizations know what to expect.")
      .max(500, "Keep the description under 500 characters."),
    quantity: z
      .string()
      .trim()
      .min(1, "Enter the total surplus quantity.")
      .refine((v) => wholeNumber.test(v) && Number(v) > 0, "Quantity must be a whole number above zero.")
      .refine((v) => Number(v) <= 10000, "That seems too large — check the quantity."),
    saleQuantity: z.string().trim(),
    donationQuantity: z.string().trim(),
    unit: z.enum(QUANTITY_UNITS as [QuantityUnit, ...QuantityUnit[]]),
    originalPrice: z.string().trim(),
    discountedPrice: z.string().trim(),
    pickupDeadline: z.string(),
    safetyDeclared: z.boolean(),
    preparedAt: z.string().optional(),
    expiresAt: z
      .string()
      .min(1, "Enter the safe collection deadline.")
      .refine((v) => !Number.isNaN(new Date(v).getTime()), "Enter a valid date and time.")
      .refine((v) => new Date(v).getTime() > Date.now() + 15 * 6e4, "The deadline must be at least 15 minutes from now."),
    storage: z.enum(STORAGE_OPTIONS as [StorageRequirement, ...StorageRequirement[]]),
    address: z.string().trim().min(5, "Enter the pickup street address."),
    area: z.string().trim().min(2, "Enter the neighborhood or area."),
    instructions: z.string().trim().max(240, "Keep pickup instructions under 240 characters.").optional(),
    contactName: z.string().trim().min(2, "Enter a contact name for pickup."),
    contactPhone: z
      .string()
      .trim()
      .refine((v) => v.replace(/\D/g, "").length >= 7, "Enter a phone number customers and organizations can call."),
    contactEmail: z.union([z.literal(""), z.string().trim().email("Enter a valid email address.")]).optional(),
  })
  .superRefine((v, ctx) => {
    const total = Number(v.quantity) || 0;
    const sells = v.mode !== "donate";
    const donates = v.mode !== "sell";

    if (v.mode === "split") {
      const sale = v.saleQuantity === "" ? NaN : Number(v.saleQuantity);
      const donation = v.donationQuantity === "" ? NaN : Number(v.donationQuantity);
      if (!wholeNumber.test(v.saleQuantity) || sale < 1) ctx.addIssue({ code: "custom", path: ["saleQuantity"], message: "Allocate at least 1 unit to sale." });
      if (!wholeNumber.test(v.donationQuantity) || donation < 1)
        ctx.addIssue({ code: "custom", path: ["donationQuantity"], message: "Allocate at least 1 unit to donation." });
      if (total && sale + donation > total)
        ctx.addIssue({ code: "custom", path: ["donationQuantity"], message: `Sale + donation can't exceed the batch total of ${total}.` });
    }

    if (sells) {
      const original = Number(v.originalPrice);
      const discounted = Number(v.discountedPrice);
      if (!money.test(v.originalPrice) || original <= 0) ctx.addIssue({ code: "custom", path: ["originalPrice"], message: "Enter the regular price per unit." });
      if (!money.test(v.discountedPrice) || discounted <= 0) ctx.addIssue({ code: "custom", path: ["discountedPrice"], message: "Enter the discounted price per unit." });
      else if (original > 0 && discounted >= original)
        ctx.addIssue({ code: "custom", path: ["discountedPrice"], message: "The discounted price must be lower than the original price." });
      const deadline = new Date(v.pickupDeadline).getTime();
      if (!v.pickupDeadline || Number.isNaN(deadline)) ctx.addIssue({ code: "custom", path: ["pickupDeadline"], message: "Enter a customer pickup deadline." });
      else if (deadline < Date.now() + 15 * 6e4) ctx.addIssue({ code: "custom", path: ["pickupDeadline"], message: "The pickup deadline must be at least 15 minutes from now." });
      else if (v.expiresAt && deadline > new Date(v.expiresAt).getTime())
        ctx.addIssue({ code: "custom", path: ["pickupDeadline"], message: "Customers must collect before the safe collection deadline." });
    }

    if (donates && !v.safetyDeclared) {
      ctx.addIssue({ code: "custom", path: ["safetyDeclared"], message: "Confirm the food handling and safety declaration to donate." });
    }
  })
  .refine((v) => !v.preparedAt || new Date(v.preparedAt).getTime() <= Date.now() + 6e4, {
    path: ["preparedAt"],
    message: "Preparation time can't be in the future.",
  })
  .refine((v) => !v.preparedAt || new Date(v.preparedAt).getTime() < new Date(v.expiresAt).getTime(), {
    path: ["expiresAt"],
    message: "The deadline must be after the preparation time.",
  });

export type DonationFormValues = z.input<typeof donationFormSchema>;
export type DonationFormErrors = Partial<Record<keyof DonationFormValues, string>>;

export function validateDonationForm(values: DonationFormValues, options: { draft?: boolean } = {}): DonationFormErrors {
  const result = donationFormSchema.safeParse(values);
  if (result.success) return {};
  const errors: DonationFormErrors = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0] as keyof DonationFormValues;
    // Drafts can be saved before the safety declaration is signed.
    if (options.draft && key === "safetyDeclared") continue;
    if (key && !errors[key]) errors[key] = issue.message;
  }
  return errors;
}

/** Resolved sale/donation split for the current form values. */
export function resolveAllocation(v: Pick<DonationFormValues, "mode" | "quantity" | "saleQuantity" | "donationQuantity">) {
  const total = wholeNumber.test(v.quantity.trim()) ? Number(v.quantity) : 0;
  if (v.mode === "sell") return { total, sale: total, donation: 0 };
  if (v.mode === "donate") return { total, sale: 0, donation: total };
  const sale = wholeNumber.test(v.saleQuantity.trim()) ? Number(v.saleQuantity) : 0;
  const donation = wholeNumber.test(v.donationQuantity.trim()) ? Number(v.donationQuantity) : 0;
  return { total, sale, donation };
}

const isPositiveWhole = (n: number) => Number.isInteger(n) && n > 0;

/** Validates allocation rules shared by the form, client service, and API routes. */
export function checkAllocation(
  input: Pick<CreateDonationInput, "mode" | "quantity" | "saleQuantity" | "donationQuantity" | "originalPrice" | "discountedPrice">,
): string | null {
  const { mode, quantity, saleQuantity, donationQuantity } = input;
  if (!isPositiveWhole(quantity)) return "Total quantity must be a whole number above zero.";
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

/**
 * Date rules for a listing, enforced on every save (not only in the form):
 * a valid safe-collection deadline in the future, a customer pickup deadline
 * before it, and a preparation time in the past.
 */
export function checkListingTimes(
  input: Pick<CreateDonationInput, "mode" | "expiresAt" | "pickupDeadline" | "preparedAt">,
  now = Date.now(),
): string | null {
  const expires = new Date(input.expiresAt).getTime();
  if (!input.expiresAt || Number.isNaN(expires)) return "Enter a valid safe collection deadline.";
  // 5 minutes of slack over the form's 15-minute rule, for slow submissions.
  if (expires <= now + 5 * 6e4) return "The safe collection deadline must be in the future.";
  if (input.mode !== "donate" && input.pickupDeadline) {
    const pickup = new Date(input.pickupDeadline).getTime();
    if (Number.isNaN(pickup)) return "Enter a valid customer pickup deadline.";
    if (pickup <= now) return "The customer pickup deadline must be in the future.";
    if (pickup > expires) return "Customers must collect before the safe collection deadline.";
  }
  if (input.preparedAt) {
    const prepared = new Date(input.preparedAt).getTime();
    if (Number.isNaN(prepared)) return "Enter a valid preparation time.";
    if (prepared > now + 6e4) return "Preparation time can't be in the future.";
    if (prepared >= expires) return "The deadline must be after the preparation time.";
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* API request payload schemas (shared between routes and services)   */
/* ------------------------------------------------------------------ */

const donorTypes = ["restaurant", "bakery", "caterer", "grocer", "hotel", "cafe", "wedding_hall", "event_organizer"] as const;

export const createDonationPayloadSchema = z.object({
  title: z.string().trim().min(3).max(80),
  category: z.enum(FOOD_CATEGORIES as [FoodCategory, ...FoodCategory[]]),
  description: z.string().trim().min(10).max(500),
  mode: z.enum(LISTING_MODES as [ListingMode, ...ListingMode[]]),
  quantity: z.number().int().min(1).max(10000),
  saleQuantity: z.number().int().min(0),
  donationQuantity: z.number().int().min(0),
  unit: z.enum(QUANTITY_UNITS as [QuantityUnit, ...QuantityUnit[]]),
  originalPrice: z.number().positive().optional(),
  discountedPrice: z.number().positive().optional(),
  pickupDeadline: z.string().optional(),
  safetyDeclared: z.boolean().optional(),
  draft: z.boolean().optional(),
  preparedAt: z.string().optional(),
  expiresAt: z.string().min(1),
  storage: z.enum(STORAGE_OPTIONS as [StorageRequirement, ...StorageRequirement[]]),
  address: z.string().trim().min(5),
  area: z.string().trim().min(2),
  instructions: z.string().trim().max(240).optional(),
  contactName: z.string().trim().min(2),
  contactPhone: z.string().trim().min(7),
  contactEmail: z.union([z.literal(""), z.string().trim().email()]).optional(),
  image: z.string().optional(),
});

export const cancelDonationPayloadSchema = z.object({
  reason: z.string().trim().max(240).optional(),
});

export const reservePayloadSchema = z.object({
  customerName: z.string().trim().min(1, "Enter a name for the reservation.").max(120),
  customerPhone: z.string().trim().max(40).optional(),
  quantity: z.number().int().positive("Choose a whole number of portions."),
});

export const updateReservationPayloadSchema = z.object({
  listingId: z.string().min(1).optional(),
  to: z.enum(["completed", "cancelled"]),
});

export const claimPayloadSchema = z.object({
  ngoId: z.string().min(1, "Choose an organization."),
  quantity: z.number().int().positive("Choose a whole quantity above zero."),
  note: z.string().trim().max(300).optional(),
  score: z.number().int().min(0).max(100).optional(),
});

export const updateClaimPayloadSchema = z.object({
  listingId: z.string().min(1).optional(),
  to: z.enum(["offered", "accepted", "picked_up", "received", "declined", "released"]),
  receivedQuantity: z.number().int().min(0).optional(),
  /** Required (except for admins) when confirming pickup: the 6-digit handover code. */
  pickupCode: z.string().max(12).optional(),
});

export const distributionPayloadSchema = z.object({
  listingId: z.string().min(1).optional(),
  mealsServed: z.number().int().min(0).max(100_000),
  note: z.string().max(500).optional(),
});

export const safetyReportPayloadSchema = z.object({
  claimId: z.string().min(1).max(80).optional(),
  reason: z.enum(["spoiled", "temperature", "allergen", "packaging", "contamination", "other"]),
  details: z.string().trim().min(5, "Describe the problem in a few words.").max(1000),
});

export const resolveCasePayloadSchema = z.object({
  caseId: z.string().min(3).max(120),
  action: z.enum(["resolved", "dismissed"]),
  note: z.string().max(500),
});

export const confirmMatchPayloadSchema = z.object({
  ngoId: z.string().min(1),
  quantity: z.number().int().positive(),
  score: z.number().int().min(0).max(100),
});

export const profilePatchPayloadSchema = z.object({
  profile: z
    .object({
      name: z.string().trim().min(2).max(100).optional(),
      role: z.string().trim().min(1).max(100).optional(),
      email: z.string().trim().email().optional(),
      phone: z.string().trim().max(40).optional(),
      organization: z
        .object({
          name: z.string().trim().min(2).max(120).optional(),
          type: z.enum(donorTypes).optional(),
          address: z.string().trim().min(2).max(200).optional(),
          area: z.string().trim().min(1).max(100).optional(),
        })
        .optional(),
    })
    .optional(),
  preferences: z
    .object({
      notifications: z.record(z.string(), z.boolean()).optional(),
      display: z.record(z.string(), z.boolean()).optional(),
      business: z.object({ commissionRate: z.number().min(0).max(0.5) }).optional(),
    })
    .optional(),
  readNotificationIds: z.array(z.string()).optional(),
});

const ngoTypes = ["food_bank", "shelter", "community_kitchen", "youth_program", "mutual_aid", "senior_services"] as const;
const verificationStatuses = ["verified", "pending", "unverified"] as const;

export const createNgoPayloadSchema = z.object({
  name: z.string().trim().min(2, "Enter the organization name (at least 2 characters).").max(100),
  type: z.enum(ngoTypes),
  area: z.string().trim().min(2, "Enter the neighborhood or area.").max(80),
  address: z.string().trim().min(5, "Enter the street address.").max(160),
  mission: z.string().trim().min(10, "Add a short mission description (at least 10 characters).").max(320),
  acceptedCategories: z.array(z.enum(FOOD_CATEGORIES as [FoodCategory, ...FoodCategory[]])).min(1, "Select at least one food category."),
  dailyCapacityMeals: z.number().int().min(10, "Daily capacity must be at least 10 meals.").max(20000),
  coldStorage: z.boolean(),
  hasVehicle: z.boolean(),
  responseMinutes: z.number().int().min(5, "Response time must be at least 5 minutes.").max(240),
  verificationStatus: z.enum(verificationStatuses).optional(),
  contactName: z.string().trim().min(2, "Enter a primary contact name.").max(100),
  contactEmail: z.string().trim().email("Enter a valid contact email."),
  contactPhone: z.string().trim().refine((v) => v.replace(/\D/g, "").length >= 7, "Enter a valid phone number."),
  peopleServedWeekly: z.number().int().min(0).max(100000),
  hours: z.string().trim().min(3, "Enter operating hours.").max(80),
});
