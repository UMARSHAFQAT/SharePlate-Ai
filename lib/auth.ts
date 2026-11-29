/**
 * Account roles and the signed-in viewer. Client-safe (no server imports).
 */
import type { VerificationStatus } from "./types";

export type Role = "business" | "ngo" | "customer" | "admin";

export type ApprovalStatus = "pending" | "approved" | "rejected" | "suspended";

export interface Viewer {
  id: string;
  email: string;
  name: string;
  phone: string;
  role: Role;
  /** Business accounts: the food business they manage. */
  organizationId?: string;
  organizationName?: string;
  approvalStatus?: ApprovalStatus;
  reviewNote?: string;
  /** NGO accounts: the organization they represent. */
  ngoId?: string;
  ngoName?: string;
  ngoVerification?: VerificationStatus;
  ngoSuspended?: boolean;
}

export const ROLE_LABEL: Record<Role, string> = {
  business: "Food business",
  ngo: "NGO",
  customer: "Customer",
  admin: "Admin",
};

/** A business may list food only once an admin has approved it. */
export function isBusinessActive(v: Viewer) {
  return v.role === "business" && v.approvalStatus === "approved";
}

/** An NGO may see and claim donations only once verified and not suspended. */
export function isNgoActive(v: Viewer) {
  return v.role === "ngo" && v.ngoVerification === "verified" && !v.ngoSuspended;
}

/** Where each account lands after signing in. */
export function homeFor(v: Viewer): string {
  switch (v.role) {
    case "admin":
      return "/admin";
    case "customer":
      return "/shop";
    case "business":
      return isBusinessActive(v) ? "/dashboard" : "/pending";
    case "ngo":
      return isNgoActive(v) ? "/ngo" : "/pending";
  }
}

/** Ready-made accounts seeded by supabase/migrations/001_auth_roles.sql. */
export const SAMPLE_PASSWORD = "SharePlate@2026";

export const SAMPLE_ACCOUNTS: { role: Role; label: string; email: string; who: string }[] = [
  { role: "business", label: "Restaurant", email: "restaurant@shareplate.pk", who: "Copper Pot Kitchen · Gulberg III" },
  { role: "business", label: "Bakery", email: "bakery@shareplate.pk", who: "Model Town Bakehouse · Model Town" },
  { role: "ngo", label: "NGO", email: "ngo@shareplate.pk", who: "Lahore Harvest Pantry · verified" },
  { role: "customer", label: "Customer", email: "customer@shareplate.pk", who: "Ayesha Khan" },
  { role: "admin", label: "Admin", email: "admin@shareplate.pk", who: "Platform administrator" },
];
