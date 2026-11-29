/**
 * Account registration for customers, food businesses and NGOs.
 * Businesses start "pending" and NGOs start "pending verification" until an admin approves them.
 */
import { z } from "zod";
import { FOOD_CATEGORIES } from "../constants";
import { LAHORE_CENTER, resolveLahoreCoords } from "../locations";
import type { FoodCategory, NGO } from "../types";
import { query, withTransaction } from "./db";
import { createNgo } from "./repository";

const password = z
  .string()
  .min(8, "Use at least 8 characters for your password.")
  .max(72, "Keep your password under 72 characters.")
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), "Use letters and at least one number in your password.");

const base = {
  name: z.string().trim().min(2, "Enter your full name.").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(120),
  phone: z
    .string()
    .trim()
    .refine((v) => v.replace(/\D/g, "").length >= 10, "Enter a valid phone number (e.g. 0300 1234567)."),
  password,
};

export const BUSINESS_TYPES = ["restaurant", "bakery", "cafe", "caterer", "hotel", "wedding_hall", "event_organizer", "grocer"] as const;
export const NGO_TYPES = ["food_bank", "shelter", "community_kitchen", "youth_program", "mutual_aid", "senior_services"] as const;

export const registerSchema = z.discriminatedUnion("role", [
  z.object({ role: z.literal("customer"), ...base }),
  z.object({
    role: z.literal("business"),
    ...base,
    businessName: z.string().trim().min(2, "Enter your business name.").max(80),
    businessType: z.enum(BUSINESS_TYPES, { message: "Choose your business type." }),
    address: z.string().trim().min(5, "Enter your business address."),
    area: z.string().trim().min(2, "Choose your area."),
    licenseNumber: z.string().trim().min(3, "Enter your food authority (e.g. PFA) license number.").max(40),
    safetyAgreed: z.literal(true, { message: "Please agree to the food safety commitment." }),
  }),
  z.object({
    role: z.literal("ngo"),
    ...base,
    ngoName: z.string().trim().min(2, "Enter your organization's name.").max(80),
    ngoType: z.enum(NGO_TYPES, { message: "Choose your organization type." }),
    registrationNumber: z.string().trim().min(3, "Enter your registration number (Social Welfare / SECP).").max(40),
    address: z.string().trim().min(5, "Enter your address."),
    area: z.string().trim().min(2, "Choose your area."),
    mission: z.string().trim().min(10, "Describe who you serve (at least 10 characters).").max(400),
    acceptedCategories: z
      .array(z.enum(FOOD_CATEGORIES as [FoodCategory, ...FoodCategory[]]))
      .min(1, "Choose at least one food category you can accept."),
    dailyCapacityMeals: z.number().int().min(10, "Daily capacity should be at least 10 meals.").max(20000),
    coldStorage: z.boolean(),
    hasVehicle: z.boolean(),
    hours: z.string().trim().min(3, "Enter your operating hours.").max(60),
  }),
]);

export type RegisterInput = z.infer<typeof registerSchema>;

async function emailTaken(email: string) {
  const res = await query("select 1 from public.app_users where lower(email) = lower($1)", [email]);
  return (res.rowCount ?? 0) > 0;
}

function slugId(prefix: string, name: string) {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 24);
  return `${prefix}-${slug || "member"}-${Math.random().toString(36).slice(2, 6)}`;
}

/** Creates the account (and its business or NGO). Returns the new user id. */
export async function registerAccount(input: RegisterInput): Promise<{ ok: true; userId: string } | { ok: false; error: string }> {
  if (await emailTaken(input.email)) return { ok: false, error: "An account with this email already exists. Try signing in." };

  if (input.role === "customer") {
    const res = await query<{ id: string }>(
      `insert into public.app_users (email, password_hash, role, name, phone)
       values ($1, crypt($2, gen_salt('bf', 10)), 'customer', $3, $4) returning id`,
      [input.email, input.password, input.name, input.phone],
    );
    return { ok: true, userId: res.rows[0].id };
  }

  if (input.role === "business") {
    const coords = resolveLahoreCoords(input.area, input.address, LAHORE_CENTER);
    const orgId = slugId("donor", input.businessName);
    const userId = await withTransaction(async (client) => {
      await client.query(
        `insert into public.organizations
           (id, name, type, address, area, lat, lng, contact_name, contact_phone, contact_email, owned_by_demo_user, approval_status, license_number, review_note)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, false, 'pending', $11, 'Registration submitted — awaiting admin review.')`,
        [orgId, input.businessName, input.businessType, input.address, input.area, coords.lat, coords.lng, input.name, input.phone, input.email, input.licenseNumber],
      );
      await client.query(
        `insert into public.profiles (id, organization_id, role, job_title, name, email, phone)
         values ($1, $2, 'business', 'Owner', $3, $4, $5)`,
        [`profile-${orgId}`, orgId, input.name, input.email, input.phone],
      );
      const res = await client.query<{ id: string }>(
        `insert into public.app_users (email, password_hash, role, name, phone, organization_id)
         values ($1, crypt($2, gen_salt('bf', 10)), 'business', $3, $4, $5) returning id`,
        [input.email, input.password, input.name, input.phone, orgId],
      );
      return res.rows[0].id;
    });
    return { ok: true, userId };
  }

  // NGO: reuse the team's createNgo so the record matches the directory exactly.
  const ngo = await createNgo({
    name: input.ngoName,
    type: input.ngoType as NGO["type"],
    area: input.area,
    address: input.address,
    mission: input.mission,
    acceptedCategories: input.acceptedCategories,
    dailyCapacityMeals: input.dailyCapacityMeals,
    coldStorage: input.coldStorage,
    hasVehicle: input.hasVehicle,
    responseMinutes: input.hasVehicle ? 30 : 50,
    verificationStatus: "pending",
    contactName: input.name,
    contactEmail: input.email,
    contactPhone: input.phone,
    peopleServedWeekly: 0,
    hours: input.hours,
  });
  if (!ngo.ok) return ngo;
  await query(
    `update public.ngos set registration_number = $2, verification_note = 'Registration submitted — awaiting admin review.' where id = $1`,
    [ngo.data.id, input.registrationNumber],
  );
  const res = await query<{ id: string }>(
    `insert into public.app_users (email, password_hash, role, name, phone, ngo_id)
     values ($1, crypt($2, gen_salt('bf', 10)), 'ngo', $3, $4, $5) returning id`,
    [input.email, input.password, input.name, input.phone, ngo.data.id],
  );
  return { ok: true, userId: res.rows[0].id };
}
