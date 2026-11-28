"use client";

import { Check, LayoutGrid, List, PackageSearch, Plus, Search, SlidersHorizontal, Sparkles, TriangleAlert, X } from "lucide-react";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/dashboard/page-header";
import { DemoBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { EmptyState, Panel, SegmentedControl } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { CATEGORY_META, CLAIM_META, FOOD_CATEGORIES, LISTING_STATUS_META, MODE_META, LISTING_MODES, URGENCY_META, getUrgency } from "@/lib/constants";
import { useDemoState, useNow } from "@/lib/hooks";
import { donationOpen, getInventory, isOpen, listingStatus } from "@/lib/inventory";
import { updateClaimStatus } from "@/lib/services/donations";
import type { ClaimStatus, Donation, DonationClaim, FoodCategory, ListingMode, ListingStatus } from "@/lib/types";
import { cn, formatQuantity } from "@/lib/utils";
import { ClaimDialog } from "./claim-dialog";
import { CardSkeleton, DonationCard } from "./donation-card";
import { isUrgentOpen } from "./donation-parts";
import { DonationTable, TableSkeleton } from "./donation-table";

type SortKey = "urgency" | "expiry" | "newest" | "quantity";

function sortDonations<T>(list: T[], get: (t: T) => Donation, key: SortKey, now: number) {
  const expiry = (d: Donation) => new Date(d.expiresAt).getTime();
  return [...list].sort((ta, tb) => {
    const a = get(ta);
    const b = get(tb);
    switch (key) {
      case "urgency": {
        const openA = isOpen(a, now) ? 0 : 1;
        const openB = isOpen(b, now) ? 0 : 1;
        if (openA !== openB) return openA - openB;
        const rank = URGENCY_META[getUrgency(a.expiresAt, now)].rank - URGENCY_META[getUrgency(b.expiresAt, now)].rank;
        return rank || expiry(a) - expiry(b);
      }
      case "expiry":
        return expiry(a) - expiry(b);
      case "newest":
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      case "quantity":
        return b.quantity - a.quantity;
    }
  });
}

function matchesQuery(d: Donation, q: string) {
  return !q || [d.title, d.donor.name, d.pickup.area, d.description, d.id].some((v) => v.toLowerCase().includes(q));
}

export function DonationsBrowser({ scope }: { scope: "all" | "mine" }) {
  return scope === "mine" ? <ListingsBrowser /> : <NgoDonationsBrowser />;
}

/* ------------------------------------------------------------------ */
/* Shared toolbar                                                      */
/* ------------------------------------------------------------------ */

function Toolbar({
  query,
  setQuery,
  category,
  setCategory,
  sort,
  setSort,
  urgentOnly,
  setUrgentOnly,
  urgentCount,
  ready,
  children,
  placeholder,
}: {
  query: string;
  setQuery: (v: string) => void;
  category: FoodCategory | "all";
  setCategory: (v: FoodCategory | "all") => void;
  sort: SortKey;
  setSort: (v: SortKey) => void;
  urgentOnly: boolean;
  setUrgentOnly: (fn: (v: boolean) => boolean) => void;
  urgentCount: number;
  ready: boolean;
  children?: React.ReactNode;
  placeholder: string;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 xl:flex-row xl:items-center">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" aria-hidden />
        <Input type="search" aria-label={placeholder} placeholder={`${placeholder}…`} value={query} onChange={(e) => setQuery(e.target.value)} className="pl-9" />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-[calc(50%-4px)] sm:w-44">
          <Select aria-label="Food category" value={category} onChange={(e) => setCategory(e.target.value as FoodCategory | "all")}>
            <option value="all">All categories</option>
            {FOOD_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_META[c].label}
              </option>
            ))}
          </Select>
        </div>
        <div className="w-[calc(50%-4px)] sm:w-48">
          <Select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
            <option value="urgency">Sort: Most urgent</option>
            <option value="expiry">Sort: Deadline</option>
            <option value="newest">Sort: Newest</option>
            <option value="quantity">Sort: Largest batch</option>
          </Select>
        </div>
        <button
          type="button"
          aria-pressed={urgentOnly}
          onClick={() => setUrgentOnly((v) => !v)}
          className={cn(
            "inline-flex h-10 items-center gap-2 rounded-lg border px-3 text-sm font-medium transition",
            urgentOnly ? "border-warning/60 bg-warning-soft text-warning-ink" : "border-line-strong bg-white text-ink/80 hover:border-ink/25",
          )}
        >
          <TriangleAlert className="size-4" aria-hidden />
          Urgent only
          {ready && urgentCount > 0 && <span className="rounded bg-white/70 px-1 text-[11px] font-semibold tabular">{urgentCount}</span>}
        </button>
        {children}
      </div>
    </div>
  );
}

function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  counts,
  ready,
  label,
}: {
  tabs: { value: T; label: string; dot?: string }[];
  value: T;
  onChange: (v: T) => void;
  counts: Record<string, number>;
  ready: boolean;
  label: string;
}) {
  return (
    <div className="-mx-4 mb-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
      <div role="tablist" aria-label={label} className="flex min-w-max gap-1 border-b border-line">
        {tabs.map((t) => {
          const active = value === t.value;
          return (
            <button
              key={t.value}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => onChange(t.value)}
              className={cn(
                "relative -mb-px flex h-10 items-center gap-2 border-b-2 px-3 text-sm font-medium transition",
                active ? "border-forest text-ink" : "border-transparent text-muted hover:text-ink",
              )}
            >
              {t.dot && <span className={cn("size-1.5 rounded-full", t.dot)} aria-hidden />}
              {t.label}
              <span className={cn("rounded px-1.5 text-[11px] font-semibold tabular", active ? "bg-forest text-white" : "bg-sand text-muted")}>
                {ready ? counts[t.value] ?? 0 : "–"}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ResultLine({ ready, shown, total, noun, hasFilters, onClear }: { ready: boolean; shown: number; total: number; noun: string; hasFilters: boolean; onClear: () => void }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3 text-sm text-muted" aria-live="polite">
      <p>
        {ready ? (
          <>
            Showing <span className="font-semibold text-ink">{shown}</span> of {total} {noun}
          </>
        ) : (
          `Loading ${noun}…`
        )}
      </p>
      {hasFilters && (
        <button type="button" onClick={onClear} className="inline-flex items-center gap-1 font-semibold text-emerald hover:text-emerald-dark">
          <X className="size-3.5" aria-hidden /> Clear filters
        </button>
      )}
    </div>
  );
}

function LoadingGrid() {
  return (
    <div className="stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      {Array.from({ length: 6 }).map((_, i) => (
        <CardSkeleton key={i} />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Business: Food Listings / Inventory                                 */
/* ------------------------------------------------------------------ */

type ListingTab = "active" | ListingStatus | "all";

const LISTING_TABS: { value: ListingTab; label: string; dot?: string }[] = [
  { value: "active", label: "Active" },
  ...(["draft", "available", "partially_reserved", "fully_reserved", "donation_pending", "partially_completed", "completed", "expired", "cancelled"] as ListingStatus[]).map(
    (s) => ({ value: s as ListingTab, label: LISTING_STATUS_META[s].label, dot: LISTING_STATUS_META[s].dot }),
  ),
  { value: "all", label: "All" },
];

function ListingsBrowser() {
  const { ready, donations, profile } = useDemoState();
  const now = useNow();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<FoodCategory | "all">("all");
  const [mode, setMode] = useState<ListingMode | "all">("all");
  const [tab, setTab] = useState<ListingTab>("active");
  const [sort, setSort] = useState<SortKey>("urgency");
  const [urgentOnly, setUrgentOnly] = useState(false);
  const [view, setView] = useState<"grid" | "table">("grid");

  const base = useMemo(() => donations.filter((d) => d.ownedByCurrentUser), [donations]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: base.length, active: 0 };
    for (const d of base) {
      const s = listingStatus(d, now);
      c[s] = (c[s] ?? 0) + 1;
      if (isOpen(d, now)) c.active += 1;
    }
    return c;
  }, [base, now]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = base.filter((d) => {
      if (!matchesQuery(d, q)) return false;
      if (category !== "all" && d.category !== category) return false;
      if (mode !== "all" && d.mode !== mode) return false;
      if (tab === "active" && !isOpen(d, now)) return false;
      if (tab !== "active" && tab !== "all" && listingStatus(d, now) !== tab) return false;
      if (urgentOnly && !isUrgentOpen(d, now)) return false;
      return true;
    });
    return sortDonations(list, (d) => d, sort, now);
  }, [base, query, category, mode, tab, urgentOnly, sort, now]);

  const hasFilters = Boolean(query) || category !== "all" || mode !== "all" || urgentOnly || tab !== "active";
  const clear = () => {
    setQuery("");
    setCategory("all");
    setMode("all");
    setUrgentOnly(false);
    setTab("active");
  };

  return (
    <>
      <PageHeader
        eyebrow={<DemoBadge />}
        title="Food Listings"
        description={`Every surplus batch ${profile.organization.name} has listed — one shared inventory, split between discounted sale and NGO donation.`}
        actions={
          <ButtonLink href="/dashboard/donations/new">
            <Plus aria-hidden /> New listing
          </ButtonLink>
        }
      />
      <Tabs tabs={LISTING_TABS} value={tab} onChange={setTab} counts={counts} ready={ready} label="Filter by listing status" />
      <Toolbar
        query={query}
        setQuery={setQuery}
        category={category}
        setCategory={setCategory}
        sort={sort}
        setSort={setSort}
        urgentOnly={urgentOnly}
        setUrgentOnly={setUrgentOnly}
        urgentCount={base.filter((d) => isUrgentOpen(d, now)).length}
        ready={ready}
        placeholder="Search your listings"
      >
        <div className="w-[calc(50%-4px)] sm:w-36">
          <Select aria-label="Listing mode" value={mode} onChange={(e) => setMode(e.target.value as ListingMode | "all")}>
            <option value="all">All modes</option>
            {LISTING_MODES.map((m) => (
              <option key={m} value={m}>
                {MODE_META[m].label}
              </option>
            ))}
          </Select>
        </div>
        <SegmentedControl
          label="Layout"
          value={view}
          onChange={setView}
          options={[
            { value: "grid", label: "Grid", icon: <LayoutGrid aria-hidden /> },
            { value: "table", label: "Table", icon: <List aria-hidden /> },
          ]}
        />
      </Toolbar>
      <ResultLine ready={ready} shown={filtered.length} total={base.length} noun="listings" hasFilters={hasFilters} onClear={clear} />

      {!ready ? (
        view === "grid" ? (
          <LoadingGrid />
        ) : (
          <Panel>
            <TableSkeleton rows={6} />
          </Panel>
        )
      ) : filtered.length === 0 ? (
        <Panel>
          <EmptyState
            icon={hasFilters ? <SlidersHorizontal aria-hidden /> : <PackageSearch aria-hidden />}
            title={hasFilters ? "No listings match these filters" : "You haven't listed anything yet"}
            description={hasFilters ? "Try a different status, mode or search term — or clear the filters." : "List a surplus batch to sell, donate, or split between both."}
            action={
              hasFilters ? (
                <Button variant="secondary" onClick={clear}>
                  Clear filters
                </Button>
              ) : (
                <ButtonLink href="/dashboard/donations/new">
                  <Plus aria-hidden /> New listing
                </ButtonLink>
              )
            }
          />
        </Panel>
      ) : view === "grid" ? (
        <div className="stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {filtered.map((d) => (
            <DonationCard key={d.id} donation={d} now={now} />
          ))}
        </div>
      ) : (
        <Panel className="overflow-hidden">
          <DonationTable donations={filtered} now={now} showDonor={false} />
        </Panel>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* NGO portal: donation allocation only                                */
/* ------------------------------------------------------------------ */

type NgoTab = "open" | "offered" | "accepted" | "picked_up" | "received" | "all";

const NGO_TABS: { value: NgoTab; label: string; dot?: string }[] = [
  { value: "open", label: "Open to claim", dot: "bg-emerald-500" },
  { value: "offered", label: "Offers", dot: CLAIM_META.offered.dot },
  { value: "accepted", label: "Accepted", dot: CLAIM_META.accepted.dot },
  { value: "picked_up", label: "Pickup confirmed", dot: CLAIM_META.picked_up.dot },
  { value: "received", label: "Received", dot: CLAIM_META.received.dot },
  { value: "all", label: "All donation batches" },
];

interface Item {
  key: string;
  donation: Donation;
  claim?: DonationClaim;
}

function NgoDonationsBrowser() {
  const { ready, donations, ngos } = useDemoState();
  const now = useNow();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<FoodCategory | "all">("all");
  const [tab, setTab] = useState<NgoTab>("open");
  const [sort, setSort] = useState<SortKey>("urgency");
  const [urgentOnly, setUrgentOnly] = useState(false);
  const [asNgo, setAsNgo] = useState<string>("all");
  const [claiming, setClaiming] = useState<Donation | null>(null);
  const [busyClaim, setBusyClaim] = useState<string | null>(null);

  const ngo = ngos.find((n) => n.id === asNgo);
  // NGOs only ever see batches that carry a donation allocation.
  const base = useMemo(() => donations.filter((d) => !d.draft && d.donationQuantity > 0), [donations]);

  const itemsFor = useMemo(
    () =>
      (t: NgoTab): Item[] => {
        if (t === "open" || t === "all") {
          return base
            .filter((d) => {
              if (t === "open" && !(donationOpen(d, now) && getInventory(d).donationAvailable > 0)) return false;
              if (t === "open" && ngo && !ngo.acceptedCategories.includes(d.category)) return false;
              return true;
            })
            .map((d) => ({ key: d.id, donation: d, claim: ngo ? [...d.claims].reverse().find((c) => c.ngoId === ngo.id) : undefined }));
        }
        return base.flatMap((d) =>
          d.claims.filter((c) => c.status === (t as ClaimStatus) && (!ngo || c.ngoId === ngo.id)).map((c) => ({ key: c.id, donation: d, claim: c })),
        );
      },
    [base, now, ngo],
  );

  const counts = useMemo(() => Object.fromEntries(NGO_TABS.map((t) => [t.value, itemsFor(t.value).length])), [itemsFor]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = itemsFor(tab).filter(({ donation: d }) => {
      if (!matchesQuery(d, q)) return false;
      if (category !== "all" && d.category !== category) return false;
      if (urgentOnly && !isUrgentOpen(d, now)) return false;
      return true;
    });
    return sortDonations(list, (i) => i.donation, sort, now);
  }, [itemsFor, tab, query, category, urgentOnly, sort, now]);

  const hasFilters = Boolean(query) || category !== "all" || urgentOnly;
  const clear = () => {
    setQuery("");
    setCategory("all");
    setUrgentOnly(false);
  };

  const respond = async (d: Donation, c: DonationClaim, to: "accepted" | "declined") => {
    setBusyClaim(c.id);
    const res = await updateClaimStatus(d.id, c.id, to);
    setBusyClaim(null);
    const name = ngos.find((n) => n.id === c.ngoId)?.name ?? "The NGO";
    if (!res.ok) {
      toast({ title: "Action not allowed", description: res.error, variant: "error" });
      return;
    }
    toast(
      to === "accepted"
        ? { title: "Offer accepted", description: `${name} will collect ${formatQuantity(c.quantity, d.unit)} — free of charge. Not complete until received.`, variant: "success" }
        : {
            title: "Offer declined",
            description: `${formatQuantity(c.quantity, d.unit)} returned to the donation pool.`,
            variant: "info",
            action: { label: "Recommend another NGO", href: `/dashboard/matching?donation=${d.id}` },
          },
    );
  };

  return (
    <>
      <PageHeader
        eyebrow={<DemoBadge label="NGO portal · demo" />}
        title="NGO Donations"
        description="Donation allocations that businesses have set aside for charity. NGOs only see the donated quantity — never the commercial sale stock — and never pay for it."
        actions={
          <div className="w-full sm:w-64">
            <Select aria-label="View as organization" value={asNgo} onChange={(e) => setAsNgo(e.target.value)}>
              <option value="all">Viewing as: all organizations</option>
              {ngos.map((n) => (
                <option key={n.id} value={n.id}>
                  Viewing as: {n.name}
                </option>
              ))}
            </Select>
          </div>
        }
      />
      {ngo && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-white px-4 py-3 text-[13px] text-muted">
          <span className="grid size-7 place-items-center rounded-lg text-[11px] font-bold text-white" style={{ backgroundColor: ngo.accent }} aria-hidden>
            {ngo.initials}
          </span>
          Showing what <span className="font-semibold text-ink">{ngo.name}</span> sees: batches in categories it accepts, plus its own offers and claims.
        </div>
      )}
      <Tabs tabs={NGO_TABS} value={tab} onChange={setTab} counts={counts} ready={ready} label="Filter donations" />
      <Toolbar
        query={query}
        setQuery={setQuery}
        category={category}
        setCategory={setCategory}
        sort={sort}
        setSort={setSort}
        urgentOnly={urgentOnly}
        setUrgentOnly={setUrgentOnly}
        urgentCount={base.filter((d) => isUrgentOpen(d, now) && getInventory(d).donationAvailable > 0).length}
        ready={ready}
        placeholder="Search by food, business or area"
      />
      <ResultLine ready={ready} shown={filtered.length} total={counts[tab] ?? 0} noun={tab === "open" || tab === "all" ? "batches" : "claims"} hasFilters={hasFilters} onClear={clear} />

      {!ready ? (
        <LoadingGrid />
      ) : filtered.length === 0 ? (
        <Panel>
          <EmptyState
            icon={hasFilters ? <SlidersHorizontal aria-hidden /> : <PackageSearch aria-hidden />}
            title={hasFilters ? "Nothing matches these filters" : tab === "offered" ? "No offers waiting" : tab === "open" ? "No open donations right now" : "Nothing here yet"}
            description={
              hasFilters
                ? "Try a different search term or category."
                : tab === "offered"
                  ? "Send an offer from the AI Rescue Coordinator and it will appear here for the NGO to accept or decline."
                  : "When businesses allocate surplus for donation it will appear here."
            }
            action={
              hasFilters ? (
                <Button variant="secondary" onClick={clear}>
                  Clear filters
                </Button>
              ) : tab === "offered" ? (
                <ButtonLink href="/dashboard/matching">
                  <Sparkles aria-hidden /> Open coordinator
                </ButtonLink>
              ) : undefined
            }
          />
        </Panel>
      ) : (
        <div className="stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {filtered.map(({ key, donation, claim }) => (
            <div key={key} className="flex flex-col">
              <DonationCard donation={donation} now={now} view="ngo" ngoClaim={claim} onClaim={setClaiming} />
              {claim && (tab !== "open" || ngo) && (
                <div className="-mt-2 rounded-b-2xl border border-t-0 border-line bg-ivory px-4 pb-3 pt-4 text-xs">
                  <p className="text-muted">
                    <span className="font-semibold text-ink">{ngos.find((n) => n.id === claim.ngoId)?.name}</span> · {formatQuantity(claim.quantity, donation.unit)}
                  </p>
                  {claim.status === "offered" && (
                    <div className="mt-2 flex gap-2">
                      <Button size="sm" className="flex-1" loading={busyClaim === claim.id} onClick={() => respond(donation, claim, "accepted")}>
                        <Check aria-hidden /> Accept offer
                      </Button>
                      <Button size="sm" variant="secondary" disabled={busyClaim === claim.id} onClick={() => respond(donation, claim, "declined")}>
                        Decline
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {claiming && <ClaimDialog donation={claiming} open={Boolean(claiming)} onClose={() => setClaiming(null)} />}
    </>
  );
}
