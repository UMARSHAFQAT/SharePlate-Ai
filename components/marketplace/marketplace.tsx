"use client";

import { Clock, HandHeart, Info, MapPin, Search, ShoppingBag, SlidersHorizontal, Store, Timer, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/dashboard/page-header";
import { PriceTag } from "@/components/donations/inventory-parts";
import { Badge, DemoBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/field";
import { FoodArt } from "@/components/ui/food-art";
import { EmptyState, Panel } from "@/components/ui/primitives";
import { CATEGORY_META, DONOR_TYPE_LABEL, FOOD_CATEGORIES, STORAGE_META } from "@/lib/constants";
import { useDemoState, useNow } from "@/lib/hooks";
import { discountPercent, getInventory, saleOpen } from "@/lib/inventory";
import type { Donation, FoodCategory } from "@/lib/types";
import { cn, formatMoney, formatQuantity, timeLeftLabel } from "@/lib/utils";
import { ReserveDialog } from "./reserve-dialog";

type Availability = "available" | "few_left" | "sold_out" | "closed";

const AVAILABILITY: Record<Availability, { label: string; cls: string }> = {
  available: { label: "Available", cls: "bg-emerald-50 text-emerald-800 ring-emerald-600/20" },
  few_left: { label: "Few left", cls: "bg-warning-soft text-warning-ink ring-warning/30" },
  sold_out: { label: "Sold out", cls: "bg-stone-100 text-stone-600 ring-stone-500/20" },
  closed: { label: "Pickup closed", cls: "bg-stone-100 text-stone-600 ring-stone-500/20" },
};

function availabilityOf(d: Donation, now: number): Availability {
  if (!saleOpen(d, now)) return "closed";
  const inv = getInventory(d);
  if (inv.saleAvailable === 0) return "sold_out";
  if (inv.saleAvailable <= 5 || inv.saleAvailable / Math.max(1, inv.saleAllocated) <= 0.2) return "few_left";
  return "available";
}

type SortKey = "deadline" | "discount" | "price" | "available";

export function Marketplace({ audience = "preview" }: { audience?: "preview" | "customer" }) {
  const customer = audience === "customer";
  const { ready, donations, backend } = useDemoState();
  // With real accounts only customers can order; businesses see a read-only preview.
  const canOrder = customer || backend === "demo";
  const now = useNow();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<FoodCategory | "all">("all");
  const [sort, setSort] = useState<SortKey>("deadline");
  const [showAll, setShowAll] = useState(false);
  const [viewing, setViewing] = useState<string | null>(null);
  const [reserving, setReserving] = useState<string | null>(null);

  // Only the SALE allocation is ever shown to customers.
  const base = useMemo(() => donations.filter((d) => !d.draft && !d.cancelledAt && d.saleQuantity > 0 && d.pricing), [donations]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = base.filter((d) => {
      if (!showAll && availabilityOf(d, now) !== "available" && availabilityOf(d, now) !== "few_left") return false;
      if (category !== "all" && d.category !== category) return false;
      if (q && ![d.title, d.donor.name, d.pickup.area, d.description].some((v) => v.toLowerCase().includes(q))) return false;
      return true;
    });
    const deadline = (d: Donation) => new Date(d.pricing!.pickupDeadline).getTime();
    return list.sort((a, b) => {
      const openA = saleOpen(a, now) && getInventory(a).saleAvailable > 0 ? 0 : 1;
      const openB = saleOpen(b, now) && getInventory(b).saleAvailable > 0 ? 0 : 1;
      if (openA !== openB) return openA - openB;
      switch (sort) {
        case "deadline":
          return deadline(a) - deadline(b);
        case "discount":
          return discountPercent(b.pricing!.originalPrice, b.pricing!.discountedPrice) - discountPercent(a.pricing!.originalPrice, a.pricing!.discountedPrice);
        case "price":
          return a.pricing!.discountedPrice - b.pricing!.discountedPrice;
        case "available":
          return getInventory(b).saleAvailable - getInventory(a).saleAvailable;
      }
    });
  }, [base, query, category, sort, showAll, now]);

  const liveCount = base.filter((d) => {
    const a = availabilityOf(d, now);
    return a === "available" || a === "few_left";
  }).length;
  const categoryCounts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const d of base) if (saleOpen(d, now) && getInventory(d).saleAvailable > 0) c[d.category] = (c[d.category] ?? 0) + 1;
    return c;
  }, [base, now]);
  const hasFilters = Boolean(query) || category !== "all" || showAll;
  const clear = () => {
    setQuery("");
    setCategory("all");
    setShowAll(false);
  };

  const viewed = donations.find((d) => d.id === viewing) ?? null;
  const reserved = donations.find((d) => d.id === reserving) ?? null;

  return (
    <>
      <PageHeader
        eyebrow={customer ? undefined : <DemoBadge label="Customer view preview" />}
        title={customer ? "Surplus food near you" : "Marketplace"}
        description={customer ? "Surplus food that's ready right now. Order, get your pickup code instantly, and collect within 45 minutes. Pay at the counter." : "Good food from local restaurants, bakeries and cafés at surplus prices. Order, then pick up right away."}
      />

      <div className="mb-6 flex gap-3 rounded-xl border border-line bg-white px-4 py-3 text-[13px] text-muted">
        <Info className="mt-0.5 size-4 shrink-0 text-emerald" aria-hidden />
        <p>
          Customers only see the portions a business allocated for sale. Portions set aside for NGOs on split batches stay in the donation pool and are never sold.{" "}
          {customer ? "Your order holds the portions for 45 minutes; uncollected orders go back on sale." : "This is a preview of what signed-in customers see."}
        </p>
      </div>

      {/* Category chips */}
      <div className="-mx-4 mb-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
        <div className="flex min-w-max gap-2" role="group" aria-label="Filter by category">
          {(["all", ...FOOD_CATEGORIES] as const).map((c) => {
            const active = category === c;
            return (
              <button
                key={c}
                type="button"
                aria-pressed={active}
                onClick={() => setCategory(c)}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold transition",
                  active ? "border-forest bg-forest text-white" : "border-line-strong bg-white text-ink/80 hover:border-ink/25",
                )}
              >
                {c === "all" ? "Everything" : CATEGORY_META[c].label}
                <span className={cn("rounded-full px-1.5 text-[11px] tabular", active ? "bg-white/15" : "bg-sand text-muted")}>
                  {ready ? (c === "all" ? liveCount : categoryCounts[c] ?? 0) : "–"}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" aria-hidden />
          <Input type="search" aria-label="Search food or restaurant" placeholder="Search food, restaurant or area…" value={query} onChange={(e) => setQuery(e.target.value)} className="pl-9" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-full sm:w-52">
            <Select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
              <option value="deadline">Sort: Pickup soonest</option>
              <option value="discount">Sort: Biggest discount</option>
              <option value="price">Sort: Lowest price</option>
              <option value="available">Sort: Most available</option>
            </Select>
          </div>
          <button
            type="button"
            aria-pressed={showAll}
            onClick={() => setShowAll((v) => !v)}
            className={cn(
              "inline-flex h-10 items-center gap-2 rounded-lg border px-3 text-sm font-medium transition",
              showAll ? "border-forest/40 bg-lime-soft text-forest" : "border-line-strong bg-white text-ink/80 hover:border-ink/25",
            )}
          >
            Include sold out &amp; closed
          </button>
        </div>
      </div>

      <div className="mb-4 flex items-center justify-between text-sm text-muted" aria-live="polite">
        <p>{ready ? <>Showing <span className="font-semibold text-ink">{items.length}</span> {items.length === 1 ? "item" : "items"}</> : "Loading marketplace…"}</p>
        {hasFilters && (
          <button type="button" onClick={clear} className="inline-flex items-center gap-1 font-semibold text-emerald hover:text-emerald-dark">
            <X className="size-3.5" aria-hidden /> Clear filters
          </button>
        )}
      </div>

      {!ready ? (
        <div className="stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton h-80 rounded-2xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <Panel>
          <EmptyState
            icon={hasFilters ? <SlidersHorizontal aria-hidden /> : <Store aria-hidden />}
            title={hasFilters ? "Nothing matches these filters" : "Nothing on sale right now"}
            description={hasFilters ? "Try another category or search term." : "When businesses list surplus for sale it shows up here."}
            action={
              hasFilters ? (
                <Button variant="secondary" onClick={clear}>
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        </Panel>
      ) : (
        <div className="stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {items.map((d) => (
            <MarketCard key={d.id} donation={d} now={now} onOpen={() => setViewing(d.id)} onReserve={canOrder ? () => setReserving(d.id) : undefined} />
          ))}
        </div>
      )}

      {viewed && (
        <ItemDialog
          donation={viewed}
          now={now}
          showBusinessLink={!customer}
          onClose={() => setViewing(null)}
          onReserve={
            canOrder
              ? () => {
                  setViewing(null);
                  setReserving(viewed.id);
                }
              : undefined
          }
        />
      )}
      {reserved && <ReserveDialog key={reserved.id} donation={reserved} open onClose={() => setReserving(null)} />}
    </>
  );
}

function MarketCard({ donation: d, now, onOpen, onReserve }: { donation: Donation; now: number; onOpen: () => void; onReserve?: () => void }) {
  const inv = getInventory(d);
  const availability = availabilityOf(d, now);
  const open = availability === "available" || availability === "few_left";
  const pct = discountPercent(d.pricing!.originalPrice, d.pricing!.discountedPrice);
  return (
    <article className={cn("group relative flex flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-soft transition duration-200 hover:-translate-y-0.5 hover:shadow-lift", !open && "opacity-70")}>
      <div className="relative">
        <FoodArt category={d.category} image={d.image} alt={d.title} className="h-40 w-full" />
        <Badge className={cn("absolute left-3 top-3 shadow-soft", AVAILABILITY[availability].cls)}>{AVAILABILITY[availability].label}</Badge>
        {pct > 0 && <span className="absolute right-3 top-3 rounded-lg bg-lime px-2 py-1 font-display text-sm font-extrabold text-forest shadow-soft">−{pct}%</span>}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="text-[15px] font-bold leading-snug">
          <button type="button" onClick={onOpen} className="text-left hover:text-emerald focus-visible:outline-none after:absolute after:inset-0">
            {d.title}
          </button>
        </h3>
        <p className="mt-0.5 truncate text-[13px] text-muted">
          {d.donor.name} · {DONOR_TYPE_LABEL[d.donor.type]}
        </p>
        <PriceTag pricing={d.pricing!} className="mt-3" />
        <dl className="mt-3 space-y-1.5 text-[13px] text-ink/80">
          <div className="flex items-center gap-1.5">
            <dt className="sr-only">Available</dt>
            <ShoppingBag className="size-3.5 text-subtle" aria-hidden />
            <dd className="tabular">
              <span className="font-semibold text-ink">{inv.saleAvailable}</span> of {inv.saleAllocated} {formatQuantity(inv.saleAllocated, d.unit).replace(/^[\d,]+\s/, "")} left
            </dd>
          </div>
          <div className="flex items-center gap-1.5">
            <dt className="sr-only">Pickup deadline</dt>
            <Timer className="size-3.5 text-subtle" aria-hidden />
            <dd>{open ? <><span className="font-semibold text-emerald-dark">Ready now</span> · open until {timeLeftLabel(d.pricing!.pickupDeadline, now)}</> : "Pickup window closed"}</dd>
          </div>
          <div className="flex items-center gap-1.5">
            <dt className="sr-only">Location</dt>
            <MapPin className="size-3.5 text-subtle" aria-hidden />
            <dd className="truncate">{d.pickup.area}</dd>
          </div>
        </dl>
        {d.mode === "split" && (
          <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-emerald">
            <HandHeart className="size-3" aria-hidden /> Part of this batch is donated to local NGOs
          </p>
        )}
        <div className="relative z-10 mt-4 flex gap-2 border-t border-line pt-4">
          <Button size="sm" className="flex-1" onClick={onReserve} disabled={!open || !onReserve} title={onReserve ? undefined : "Customers order from their own account"}>
            <ShoppingBag aria-hidden /> {!open ? AVAILABILITY[availability].label : onReserve ? "Order & pick up now" : "Customer preview"}
          </Button>
        </div>
      </div>
    </article>
  );
}

function ItemDialog({
  donation: d,
  now,
  onClose,
  onReserve,
  showBusinessLink,
}: {
  donation: Donation;
  now: number;
  onClose: () => void;
  onReserve?: () => void;
  showBusinessLink?: boolean;
}) {
  const inv = getInventory(d);
  const availability = availabilityOf(d, now);
  const open = availability === "available" || availability === "few_left";
  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      title={d.title}
      description={`${d.donor.name} · ${DONOR_TYPE_LABEL[d.donor.type]} · ${d.pickup.area}`}
      footer={
        <>
          {showBusinessLink ? (
            <Link href={`/dashboard/donations/${d.id}`} className="mr-auto self-center text-sm font-semibold text-emerald hover:text-emerald-dark" onClick={onClose}>
              Business view of this batch →
            </Link>
          ) : (
            <span className="mr-auto" />
          )}
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          {onReserve && (
            <Button onClick={onReserve} disabled={!open}>
              <ShoppingBag aria-hidden /> Order & pick up now
            </Button>
          )}
        </>
      }
    >
      <FoodArt category={d.category} image={d.image} alt={d.title} className="h-44 w-full rounded-xl" />
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <PriceTag pricing={d.pricing!} size="lg" />
        <Badge className={AVAILABILITY[availability].cls}>{AVAILABILITY[availability].label}</Badge>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-ink/80">{d.description}</p>
      <dl className="mt-4 grid grid-cols-2 gap-3 pb-2 text-[13px]">
        <Info2 icon={<ShoppingBag aria-hidden />} label="Available" value={`${formatQuantity(inv.saleAvailable, d.unit)} of ${inv.saleAllocated}`} />
        <Info2 icon={<Timer aria-hidden />} label="Ready now, open until" value={timeLeftLabel(d.pricing!.pickupDeadline, now)} />
        <Info2 icon={<MapPin aria-hidden />} label="Pickup" value={`${d.pickup.address}, ${d.pickup.area}`} />
        <Info2 icon={<Clock aria-hidden />} label="Storage" value={STORAGE_META[d.storage].label} />
        <Info2 icon={<Store aria-hidden />} label="Category" value={CATEGORY_META[d.category].label} />
        <Info2 icon={<ShoppingBag aria-hidden />} label="You save" value={`${formatMoney(d.pricing!.originalPrice - d.pricing!.discountedPrice)} per ${formatQuantity(1, d.unit).replace(/^1\s/, "")}`} />
      </dl>
    </Dialog>
  );
}

function Info2({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-lg bg-ivory px-3 py-2.5">
      <dt className="flex items-center gap-1 text-xs text-muted [&_svg]:size-3.5">
        {icon}
        {label}
      </dt>
      <dd className="mt-0.5 font-medium text-ink">{value}</dd>
    </div>
  );
}
