import { redirect } from "next/navigation";
import { type Role, type Viewer, homeFor, isBusinessActive, isNgoActive } from "../auth";
import { getViewer } from "./auth";

/**
 * Server-side page guard for role panels.
 * - Signed out → /signin
 * - Wrong role → that account's own home
 * - Business not yet approved / NGO not yet verified → /pending
 */
export async function requireRolePage(role: Role): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect("/signin");
  if (viewer.role !== role) redirect(homeFor(viewer));
  if (role === "business" && !isBusinessActive(viewer)) redirect("/pending");
  if (role === "ngo" && !isNgoActive(viewer)) redirect("/pending");
  return viewer;
}
