import {
  BarChart3,
  Boxes,
  Building2,
  HandHeart,
  LayoutDashboard,
  Route,
  Settings,
  Sparkles,
  Store,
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

export function isActive(pathname: string, item: NavItem) {
  if (item.also?.some((prefix) => pathname.startsWith(prefix))) return true;
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function pageTitle(pathname: string) {
  if (pathname === "/dashboard/donations/new") return "New Listing";
  if (/^\/dashboard\/donations\/[^/]+\/edit$/.test(pathname)) return "Edit Draft";
  if (/^\/dashboard\/donations\/[^/]+$/.test(pathname)) return "Listing Details";
  const match = [...DASHBOARD_NAV, SETTINGS_NAV].find((item) => isActive(pathname, item));
  return match?.label ?? "Dashboard";
}
