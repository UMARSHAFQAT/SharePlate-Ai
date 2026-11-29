"use client";

import { ArrowUpRight, Database, FlaskConical } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/ui/logo";
import { useDemoState, useNow } from "@/lib/hooks";
import { donationOpen, getInventory, saleOpen } from "@/lib/inventory";
import { cn } from "@/lib/utils";
import { NAV_BY_ROLE, isActive, type NavItem } from "./nav-config";
import { useViewer } from "./viewer-context";

export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { donations, ready, backend } = useDemoState();
  const now = useNow(60_000);
  const donationCount = donations.filter((d) => donationOpen(d, now) && getInventory(d).donationAvailable > 0).length;
  const saleCount = donations.filter((d) => saleOpen(d, now) && getInventory(d).saleAvailable > 0).length;
  const viewer = useViewer();
  const nav = NAV_BY_ROLE[viewer?.role ?? "business"];
  const countFor = (href: string) =>
    href === "/dashboard/donations" || href === "/ngo/donations" ? donationCount : href === "/dashboard/marketplace" || href === "/shop" ? saleCount : undefined;

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center px-5">
        <Logo href="/" tone="light" />
      </div>
      <nav aria-label="Dashboard" className="flex-1 overflow-y-auto px-3 pb-4 pt-2">
        <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/45">{nav.title}</p>
        <ul className="space-y-0.5">
          {nav.items.map((item) => (
            <li key={item.href}>
              <SidebarLink
                item={item}
                active={isActive(pathname, item)}
                onNavigate={onNavigate}
                count={!ready ? undefined : countFor(item.href)}
              />
            </li>
          ))}
        </ul>
        {nav.account && (
          <>
            <p className="px-3 pb-2 pt-6 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/45">Account</p>
            <SidebarLink item={nav.account} active={isActive(pathname, nav.account)} onNavigate={onNavigate} />
          </>
        )}
      </nav>
      <div className="p-3">
        <div className="rounded-3xl bg-white/10 p-4">
          {backend === "supabase" ? (
            <>
              <p className="flex items-center gap-2 text-[13px] font-semibold text-white">
                <Database className="size-4 text-lime" aria-hidden /> Live data
              </p>
              <p className="mt-1 text-xs leading-relaxed text-white/65">
                Every change is saved to the database and shows up instantly for businesses, NGOs and customers.
              </p>
            </>
          ) : (
            <>
              <p className="flex items-center gap-2 text-[13px] font-semibold text-white">
                <FlaskConical className="size-4 text-lime" aria-hidden /> Demo mode
              </p>
              <p className="mt-1 text-xs leading-relaxed text-white/65">
                Sample data only. Changes are saved in this browser and can be reset from Settings.
              </p>
            </>
          )}
          <Link
            href="/"
            onClick={onNavigate}
            className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-lime hover:text-white"
          >
            Back to website <ArrowUpRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      </div>
    </div>
  );
}

function SidebarLink({
  item,
  active,
  count,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  count?: number;
  onNavigate?: () => void;
}) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex h-11 items-center gap-3 rounded-full px-4 text-[14px] font-semibold transition-colors",
        active ? "bg-lime text-forest shadow-soft" : "text-white/75 hover:bg-white/10 hover:text-white",
      )}
    >
      <Icon className={cn("size-[18px] shrink-0", active ? "text-forest" : "text-white/60 group-hover:text-white")} strokeWidth={2} aria-hidden />
      <span className="flex-1 truncate">{item.label}</span>
      {item.tag && (
        <span className="rounded-full bg-coral px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">{item.tag}</span>
      )}
      {count !== undefined && count > 0 && (
        <span className={cn("min-w-6 rounded-full px-2 py-0.5 text-center text-[11px] font-bold tabular", active ? "bg-forest text-lime" : "bg-white/15 text-white")}>{count}</span>
      )}
    </Link>
  );
}
