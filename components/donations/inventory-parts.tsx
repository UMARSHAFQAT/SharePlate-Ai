"use client";

import { HandHeart, Layers, PackageCheck, ShoppingBag, Store, Truck } from "lucide-react";
import { CHANNEL_COLORS } from "@/lib/constants";
import { type Inventory, discountPercent, getInventory } from "@/lib/inventory";
import type { Donation, QuantityUnit, SalePricing } from "@/lib/types";
import { cn, formatMoney, formatNumber, formatQuantity } from "@/lib/utils";

interface Segment {
  key: string;
  label: string;
  value: number;
  color: string;
  pattern?: boolean;
}

function segmentsFor(inv: Inventory, channel: "all" | "sale" | "donation"): Segment[] {
  const sale: Segment[] = [
    { key: "sale-collected", label: "Sold & collected", value: inv.saleCollected, color: "#C85F00" },
    { key: "sale-reserved", label: "Reserved by customers", value: inv.saleReserved, color: CHANNEL_COLORS.sale },
    { key: "sale-open", label: "Open for sale", value: inv.saleAvailable, color: CHANNEL_COLORS.saleReserved, pattern: true },
  ];
  const donation: Segment[] = [
    { key: "don-received", label: "Received by NGOs", value: inv.donationReceived + inv.donationPickedUp, color: CHANNEL_COLORS.handedOver },
    { key: "don-claimed", label: "Claimed by NGOs", value: inv.donationAccepted + inv.donationOffered, color: CHANNEL_COLORS.donation },
    { key: "don-open", label: "Open for donation", value: inv.donationAvailable, color: CHANNEL_COLORS.donationClaimed, pattern: true },
  ];
  if (channel === "sale") return sale;
  if (channel === "donation") return donation;
  return [...sale, ...donation, { key: "unallocated", label: "Unallocated", value: inv.unallocated, color: CHANNEL_COLORS.unallocated }];
}

/** One bar showing how a batch is split between sale and donation and how far each side has progressed. */
export function AllocationBar({
  donation,
  channel = "all",
  className,
  showLegend = false,
  height = "h-2.5",
}: {
  donation: Donation;
  channel?: "all" | "sale" | "donation";
  className?: string;
  showLegend?: boolean;
  height?: string;
}) {
  const inv = getInventory(donation);
  const segments = segmentsFor(inv, channel).filter((s) => s.value > 0);
  const total = channel === "sale" ? inv.saleAllocated : channel === "donation" ? inv.donationAllocated : inv.total;
  const label = segments.map((s) => `${s.label}: ${formatQuantity(s.value, donation.unit)}`).join(", ");

  return (
    <div className={className}>
      <div className={cn("flex w-full gap-px overflow-hidden rounded-full bg-sand", height)} role="img" aria-label={label || "Nothing allocated"}>
        {segments.map((s) => (
          <span
            key={s.key}
            className="h-full transition-[width] duration-500 first:rounded-l-full last:rounded-r-full"
            style={{
              width: `${(s.value / Math.max(total, 1)) * 100}%`,
              backgroundColor: s.color,
              backgroundImage: s.pattern ? "repeating-linear-gradient(135deg, rgb(255 255 255 / 0.35) 0 3px, transparent 3px 6px)" : undefined,
            }}
          />
        ))}
      </div>
      {showLegend && (
        <ul className="mt-3 grid grid-cols-1 gap-x-4 gap-y-1.5 text-xs sm:grid-cols-2">
          {segmentsFor(inv, channel)
            .filter((s) => s.key !== "unallocated" || s.value > 0)
            .map((s) => (
              <li key={s.key} className="flex items-center gap-2">
                <span
                  className="size-2.5 shrink-0 rounded-sm"
                  style={{
                    backgroundColor: s.color,
                    backgroundImage: s.pattern ? "repeating-linear-gradient(135deg, rgb(255 255 255 / 0.45) 0 2px, transparent 2px 4px)" : undefined,
                  }}
                  aria-hidden
                />
                <span className="flex-1 text-muted">{s.label}</span>
                <span className="font-semibold text-ink tabular">{formatNumber(s.value)}</span>
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}

/** Compact "Sale 60 · Donation 40" summary. */
export function AllocationSummary({ donation, className }: { donation: Donation; className?: string }) {
  const inv = getInventory(donation);
  return (
    <p className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted tabular", className)}>
      {inv.saleAllocated > 0 && (
        <span className="inline-flex items-center gap-1">
          <span className="size-2 rounded-full" style={{ backgroundColor: CHANNEL_COLORS.sale }} aria-hidden />
          Sale <span className="font-semibold text-ink">{inv.saleAvailable}</span>/{inv.saleAllocated} left
        </span>
      )}
      {inv.donationAllocated > 0 && (
        <span className="inline-flex items-center gap-1">
          <span className="size-2 rounded-full" style={{ backgroundColor: CHANNEL_COLORS.donation }} aria-hidden />
          Donation <span className="font-semibold text-ink">{inv.donationAvailable}</span>/{inv.donationAllocated} left
        </span>
      )}
    </p>
  );
}

/** The six inventory indicators for one batch. */
export function InventoryStats({ donation, className }: { donation: Donation; className?: string }) {
  const inv = getInventory(donation);
  const u = donation.unit;
  const items = [
    { label: "Total batch", value: inv.total, icon: <Layers aria-hidden />, sub: `Sale ${inv.saleAllocated} · Donation ${inv.donationAllocated}` },
    { label: "Available for sale", value: inv.saleAvailable, icon: <Store aria-hidden />, sub: inv.saleAllocated ? `of ${inv.saleAllocated} allocated` : "No sale allocation", tone: "sale" },
    { label: "Reserved for customers", value: inv.saleReserved, icon: <ShoppingBag aria-hidden />, sub: `${inv.saleCollected} already collected`, tone: "sale" },
    {
      label: "Available for donation",
      value: inv.donationAvailable,
      icon: <HandHeart aria-hidden />,
      sub: inv.donationAllocated ? `of ${inv.donationAllocated} allocated` : "No donation allocation",
      tone: "donation",
    },
    {
      label: "Claimed by NGOs",
      value: inv.donationOffered + inv.donationAccepted,
      icon: <Truck aria-hidden />,
      sub: inv.donationOffered ? `${inv.donationOffered} awaiting NGO response` : "Accepted, awaiting pickup",
      tone: "donation",
    },
    { label: "Handed over", value: inv.handedOver, icon: <PackageCheck aria-hidden />, sub: "Collected by customers or NGOs" },
  ];
  return (
    <dl className={cn("grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-3", className)}>
      {items.map((it) => (
        <div key={it.label} className="bg-white p-3.5 sm:p-4">
          <dt className="flex items-center gap-1.5 text-xs font-medium text-muted [&_svg]:size-3.5">
            <span className={cn(it.tone === "sale" && "text-tangerine-dark", it.tone === "donation" && "text-emerald")}>{it.icon}</span>
            {it.label}
          </dt>
          <dd className="mt-1.5 font-display text-xl font-extrabold leading-none tabular">
            {formatNumber(it.value)}
            <span className="ml-1 text-xs font-semibold text-muted">{unitWord(it.value, u)}</span>
          </dd>
          <dd className="mt-1 text-[11px] text-subtle">{it.sub}</dd>
        </div>
      ))}
    </dl>
  );
}

function unitWord(value: number, unit: QuantityUnit) {
  return formatQuantity(value, unit).replace(/^[\d,]+\s/, "");
}

/** Original price struck through, discounted price, and % off. */
export function PriceTag({ pricing, className, size = "md" }: { pricing: SalePricing; className?: string; size?: "sm" | "md" | "lg" }) {
  const pct = discountPercent(pricing.originalPrice, pricing.discountedPrice);
  return (
    <div className={cn("flex flex-wrap items-baseline gap-x-2 gap-y-0.5", className)}>
      <span className={cn("font-display font-extrabold text-ink tabular", size === "lg" ? "text-2xl" : size === "md" ? "text-lg" : "text-[15px]")}>
        {formatMoney(pricing.discountedPrice)}
      </span>
      <s className="text-[13px] text-subtle tabular">{formatMoney(pricing.originalPrice)}</s>
      {pct > 0 && <span className="rounded bg-lime px-1.5 py-0.5 text-[11px] font-bold text-forest">−{pct}%</span>}
    </div>
  );
}
