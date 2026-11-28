import { z } from "zod";
import { FOOD_CATEGORIES, LISTING_MODES, QUANTITY_UNITS, STORAGE_OPTIONS } from "./constants";
import type { FoodCategory, ListingMode, QuantityUnit, StorageRequirement } from "./types";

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
