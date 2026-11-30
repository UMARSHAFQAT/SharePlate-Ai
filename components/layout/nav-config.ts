import type { Role } from "@/lib/auth";
import {
  Activity,
  BadgeCheck,
  BarChart3,
  Boxes,
  Building2,
  HandHeart,
  LayoutDashboard,
  Route,
  Settings,
  Sparkles,
  Store,
  ShoppingBag,
  Truck,
  Users,
  Inbox,
  History,
  Siren,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
  tag?: string;
  /** Extra path prefixes that should highlight this item. */
  also?: string[];
}

export const DASHBOARD_NAV: NavItem[] = [
  { href: "/dashboard", label: "Business Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/my-donations", label: "Food Listings", icon: Boxes, also: ["/dashboard/donations/"] },
  { href: "/dashboard/marketplace", label: "Marketplace", icon: Store },
  { href: "/dashboard/donations", label: "NGO Donations", icon: HandHeart, exact: true },
  { href: "/dashboard/ngos", label: "NGO Directory", icon: Building2 },
  { href: "/dashboard/matching", label: "AI Rescue Coordinator", icon: Sparkles },
  { href: "/dashboard/tracking", label: "Tracking", icon: Route },
  { href: "/dashboard/impact", label: "Impact & Revenue", icon: BarChart3 },
];

export const SETTINGS_NAV: NavItem = { href: "/dashboard/settings", label: "Settings", icon: Settings };

/** Business accounts: NGOs act from their own panel, so the NGO portal isn't in this menu. */
const BUSINESS_NAV = DASHBOARD_NAV.filter((item) => item.href !== "/dashboard/donations");

export const NGO_NAV: NavItem[] = [
  { href: "/ngo", label: "NGO Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/ngo/offers", label: "Offers & Pickups", icon: Inbox },
  { href: "/ngo/donations", label: "Available Donations", icon: HandHeart },
  { href: "/ngo/history", label: "Received Food", icon: History },
];

export const CUSTOMER_NAV: NavItem[] = [
  { href: "/shop", label: "Marketplace", icon: Store, exact: true },
  { href: "/shop/reservations", label: "My Orders", icon: ShoppingBag },
];

export const ADMIN_NAV: NavItem[] = [
  { href: "/admin", label: "Platform Overview", icon: Activity, exact: true },
  { href: "/admin/approvals", label: "Approvals", icon: BadgeCheck },
  { href: "/admin/businesses", label: "Food Businesses", icon: Store },
  { href: "/admin/ngos", label: "NGOs", icon: Building2 },
  { href: "/admin/escalations", label: "Escalations", icon: Siren },
  { href: "/admin/rescues", label: "All Rescues", icon: Truck },
  { href: "/admin/accounts", label: "Accounts", icon: Users },
];

export const NAV_BY_ROLE: Record<Role, { title: string; items: NavItem[]; account?: NavItem }> = {
  business: { title: "Workspace", items: BUSINESS_NAV, account: SETTINGS_NAV },
  ngo: { title: "NGO Panel", items: NGO_NAV },
  customer: { title: "Shop", items: CUSTOMER_NAV },
  admin: { title: "Admin", items: ADMIN_NAV },
};

export function isActive(pathname: string, item: NavItem) {
  if (item.also?.some((prefix) => pathname.startsWith(prefix))) return true;
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function pageTitle(pathname: string) {
  if (pathname === "/dashboard/donations/new") return "New Listing";
  if (/^\/dashboard\/donations\/[^/]+\/edit$/.test(pathname)) return "Edit Draft";
  if (/^\/dashboard\/donations\/[^/]+$/.test(pathname)) return "Listing Details";
  const match = [...DASHBOARD_NAV, SETTINGS_NAV, ...NGO_NAV, ...CUSTOMER_NAV, ...ADMIN_NAV].find((item) => isActive(pathname, item));
  return match?.label ?? "Dashboard";
}
