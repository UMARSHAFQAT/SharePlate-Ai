"use client";

import { ArrowRight, Banknote, CheckCircle2, HandHeart, Layers, PackageCheck, Plus, ShoppingBag, Sparkles, Store, Truck } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { DonationTable, TableSkeleton } from "@/components/donations/donation-table";
import { ExpiryText } from "@/components/donations/donation-parts";
import { DemoBadge, UrgencyBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { FoodArt } from "@/components/ui/food-art";
import { EmptyState, Panel, PanelHeader, SegmentedControl } from "@/components/ui/primitives";
import { CHANNEL_COLORS, OPEN_CLAIM, getUrgency } from "@/lib/constants";
import { useDemoState, useNow } from "@/lib/hooks";
import { channelSplit, computeCommercial, weeklyActivity } from "@/lib/impact";
import { donationOpen, getInventory, saleOpen } from "@/lib/inventory";
import type { Donation } from "@/lib/types";
import { cn, formatMoney, formatNumber, formatQuantity } from "@/lib/utils";
import { ActivityFeed } from "./activity-feed";
import { MetricCard, MetricSkeletons, PageHeader } from "./page-header";

function greeting(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

/** Business-side metrics for the signed-in demo account's own listings. */
function businessMetrics(own: Donation[], now: number) {
  let listed = 0, saleAvailable = 0, donationAllocated = 0, reservations = 0, reservedPortions = 0, ngoAccepted = 0, ngoAcceptedQty = 0, pending = 0, completed = 0;
  for (const d of own) {
    if (d.draft || d.cancelledAt) continue;
    const inv = getInventory(d);
    listed += inv.total;
    saleAvailable += saleOpen(d, now) ? inv.saleAvailable : 0;
    donationAllocated += inv.donationAllocated;
    const activeRes = d.reservations.filter((r) => r.status !== "cancelled");
    reservations += activeRes.length;
    reservedPortions += activeRes.reduce((s, r) => s + r.quantity, 0);
    const accepted = d.claims.filter((c) => c.status === "accepted" || c.status === "picked_up" || c.status === "received");
    ngoAccepted += accepted.length;
    ngoAcceptedQty += accepted.reduce((s, c) => s + c.quantity, 0);
    pending += d.reservations.filter((r) => r.status === "reserved").length + d.claims.filter((c) => OPEN_CLAIM.includes(c.status)).length;
    completed += d.reservations.filter((r) => r.status === "completed").length + d.claims.filter((c) => c.status === "received").length;
  }
  return { listed, saleAvailable, donationAllocated, reservations, reservedPortions, ngoAccepted, ngoAcceptedQty, pending, completed };
}

export function Overview() {
  const { ready, donations, profile, preferences, backend } = useDemoState();
  const now = useNow();
  const [scope, setScope] = useState<"all" | "mine">("mine");

  const own = useMemo(() => donations.filter((d) => d.ownedByCurrentUser), [donations]);
  const m = useMemo(() => businessMetrics(own, now), [own, now]);
  const commercial = useMemo(() => computeCommercial(donations, preferences.business.commissionRate, "account"), [donations, preferences.business.commissionRate]);
  const weeks = useMemo(() => weeklyActivity(donations, "account", now), [donations, now]);
  const needsNgo = useMemo(
    () =>
      donations
        .filter((d) => donationOpen(d, now) && getInventory(d).donationAvailable > 0)
        .sort((a, b) => new Date(a.expiresAt).getTime() - new Date(b.expiresAt).getTime())
        .slice(0, 4),
    [donations, now],
  );
  const recent = useMemo(
    () =>
      [...donations]
        .filter((d) => (scope === "all" ? !d.draft : d.ownedByCurrentUser))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 6),
    [donations, scope],
  );
  const firstName = profile.name.split(" ")[0];
  const max = Math.max(...weeks.map((w) => w.meals), 1);

  return (
    <>
      <PageHeader
        eyebrow={backend === "demo" ? <DemoBadge label="Demo workspace · sample data" /> : undefined}
        title={ready ? `${greeting(new Date(now).getHours())}, ${firstName}` : "Welcome back"}
        description={
          ready
            ? `${profile.organization.name}: ${m.pending} handover${m.pending === 1 ? "" : "s"} pending and ${needsNgo.length} batch${needsNgo.length === 1 ? "" : "es"} across the network still need an NGO.`
            : "Loading your demo workspace…"
        }
        actions={
          <>
            <ButtonLink href="/dashboard/matching" variant="secondary">
              <Sparkles aria-hidden /> Rescue coordinator
            </ButtonLink>
            <ButtonLink href="/dashboard/donations/new">
              <Plus aria-hidden /> New listing
            </ButtonLink>
          </>
        }
      />

      <QuickStart />

      {!ready ? (
        <>
          <MetricSkeletons />
          <div className="mt-3 sm:mt-4">
            <MetricSkeletons />
          </div>
        </>
      ) : (
        <div className="stagger grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <MetricCard
            accent
            label="Revenue recovered"
            value={formatMoney(commercial.grossCompleted)}
            icon={<Banknote aria-hidden />}
            hint={<span>Completed sales · {formatMoney(commercial.reservedValue)} more reserved (not revenue yet)</span>}
          />
          <MetricCard tone="sky" label="Surplus listed" value={formatNumber(m.listed)} icon={<Layers aria-hidden />} hint="Units across published batches" />
          <MetricCard tone="orange" label="Available for sale" value={formatNumber(m.saleAvailable)} icon={<Store aria-hidden />} hint="Open to customer reservations now" />
          <MetricCard tone="green" label="Allocated for donation" value={formatNumber(m.donationAllocated)} icon={<HandHeart aria-hidden />} hint="Free for verified (demo) NGOs" />
          <MetricCard tone="pink" label="Customer reservations" value={m.reservations} icon={<ShoppingBag aria-hidden />} hint={`${formatNumber(m.reservedPortions)} portions reserved or collected`} />
          <MetricCard tone="green" label="Accepted by NGOs" value={m.ngoAccepted} icon={<CheckCircle2 aria-hidden />} hint={`${formatNumber(m.ngoAcceptedQty)} units accepted`} />
          <MetricCard tone="sun" label="Pending pickups" value={m.pending} icon={<Truck aria-hidden />} hint={<Link href="/dashboard/tracking" className="font-semibold text-emerald hover:text-emerald-dark">Open tracking →</Link>} />
          <MetricCard tone="sky" label="Completed handovers" value={m.completed} icon={<PackageCheck aria-hidden />} hint="Collected by customers or received by NGOs" />
        </div>
      )}

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <SurplusDistribution donations={donations} now={now} ready={ready} ownId={profile.organization.id} />

        <Panel>
          <PanelHeader title="Needs an NGO" description="Open donation portions, soonest deadline first" />
          {!ready ? (
            <div className="space-y-3 p-6">
              {[0, 1, 2].map((i) => (
                <div key={i} className="skeleton h-16 rounded-xl" />
              ))}
            </div>
          ) : needsNgo.length ? (
            <ul className="space-y-2 p-4 sm:p-5">
              {needsNgo.map((d) => {
                const u = getUrgency(d.expiresAt, now);
                const open = getInventory(d).donationAvailable;
                return (
                  <li key={d.id} className="rounded-xl border border-line p-3 transition hover:border-line-strong hover:shadow-soft">
                    <div className="flex gap-3">
                      <FoodArt category={d.category} image={d.image} alt="" className="size-11 shrink-0 rounded-lg" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <Link href={`/dashboard/donations/${d.id}`} className="truncate text-sm font-semibold hover:text-emerald">
                            {d.title}
                          </Link>
                          {(u === "critical" || u === "high") && <UrgencyBadge urgency={u} />}
                        </div>
                        <p className="truncate text-xs text-muted">
                          {formatQuantity(open, d.unit)} for donation{d.mode === "split" ? ` · ${d.saleQuantity} on sale` : ""} · {d.pickup.area}
                        </p>
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <ExpiryText donation={d} now={now} className="text-xs" />
                          <Link
                            href={`/dashboard/matching?donation=${d.id}`}
                            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-semibold text-emerald hover:bg-lime-soft"
                          >
                            <Sparkles className="size-3" aria-hidden /> Match
                          </Link>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState icon={<CheckCircle2 aria-hidden />} title="Everything is matched" description="No open donation portions are waiting right now." />
          )}
        </Panel>

        <Panel className="xl:col-span-2">
          <PanelHeader
            title="Recent listings"
            description={scope === "mine" ? `${profile.organization.name}'s batches` : "Latest batches across the demo network"}
            action={
              <SegmentedControl
                label="Filter recent listings"
                value={scope}
                onChange={setScope}
                options={[
                  { value: "mine", label: "Mine" },
                  { value: "all", label: "Network" },
                ]}
              />
            }
          />
          <div className="mt-4 border-t border-line">
            {!ready ? (
              <TableSkeleton />
            ) : recent.length ? (
              <DonationTable donations={recent} now={now} showDonor={scope === "all"} />
            ) : (
              <EmptyState
                icon={<Layers aria-hidden />}
                title="No listings yet"
                description="List your first surplus batch and it will appear here."
                action={<ButtonLink href="/dashboard/donations/new">New listing</ButtonLink>}
              />
            )}
          </div>
          <div className="border-t border-line px-6 py-3">
            <Link href="/dashboard/my-donations" className="inline-flex items-center gap-1 text-sm font-semibold text-emerald hover:text-emerald-dark">
              View all listings <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </Panel>

        <Panel>
          <PanelHeader title="Activity" description="Reservations, offers and handovers" />
          {!ready ? <div className="skeleton m-6 h-48 rounded-xl" /> : <ActivityFeed donations={donations} now={now} limit={6} />}
        </Panel>

        <Panel className="xl:col-span-3">
          <PanelHeader
            title="Meals donated per week"
            description={`${profile.organization.name} · sample history plus NGO receipts confirmed this session`}
            action={
              <Link href="/dashboard/impact" className="text-sm font-semibold text-emerald hover:text-emerald-dark">
                Full report
              </Link>
            }
          />
          <div className="px-5 pb-5 pt-6 sm:px-6">
            {!ready ? (
              <div className="skeleton h-40 rounded-xl" />
            ) : (
              <div className="flex h-40 items-end gap-2 sm:gap-3" role="img" aria-label={`Weekly meals donated: ${weeks.map((w) => `${w.label} ${w.meals}`).join(", ")}`}>
                {weeks.map((w, i) => {
                  const last = i === weeks.length - 1;
                  return (
                    <div key={w.weekStart} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2">
                      <span className="text-[11px] font-semibold text-muted opacity-0 transition group-hover:opacity-100 tabular">{w.meals}</span>
                      <div
                        className={`w-full max-w-12 rounded-t-md transition-all duration-500 ${last ? "bg-lime" : "bg-forest/85 group-hover:bg-forest"}`}
                        style={{ height: `${Math.max(4, (w.meals / max) * 100)}%` }}
                      />
                      <span className={`h-4 whitespace-nowrap text-[10px] sm:text-[11px] ${last ? "font-semibold text-ink" : "text-subtle"}`}>
                        {last ? (
                          <>
                            <span className="sm:hidden">Now</span>
                            <span className="hidden sm:inline">{w.label}</span>
                          </>
                        ) : (
                          <span className={i % 2 ? "invisible sm:visible" : undefined}>{w.label}</span>
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </Panel>
      </div>
    </>
  );
}

/** How each business's surplus is distributed between sale and donation, and how far each side has progressed. */
function SurplusDistribution({ donations, now, ready, ownId }: { donations: Donation[]; now: number; ready: boolean; ownId: string }) {
  const rows = useMemo(() => {
    const byDonor = new Map<string, { name: string; list: Donation[] }>();
    for (const d of donations) {
      if (d.draft || d.cancelledAt) continue;
      const row = byDonor.get(d.donor.id) ?? { name: d.donor.name, list: [] };
      row.list.push(d);
      byDonor.set(d.donor.id, row);
    }
    return [...byDonor.entries()]
      .map(([id, r]) => ({ id, name: r.name, split: channelSplit(r.list, now) }))
      .sort((a, b) => Number(b.id === ownId) - Number(a.id === ownId) || b.split.total - a.split.total);
  }, [donations, now, ownId]);
  const network = useMemo(() => channelSplit(donations, now), [donations, now]);
  const salePct = network.total ? Math.round((network.saleAllocated / network.total) * 100) : 0;
  const donationPct = network.total ? Math.round((network.donationAllocated / network.total) * 100) : 0;

  const legend = [
    { label: "Sold", color: "#C85F00" },
    { label: "Reserved", color: CHANNEL_COLORS.sale },
    { label: "Open or unsold", color: CHANNEL_COLORS.saleReserved, pattern: true },
    { label: "Received by NGOs", color: CHANNEL_COLORS.handedOver },
    { label: "Claimed by NGOs", color: CHANNEL_COLORS.donation },
    { label: "Open or unclaimed", color: CHANNEL_COLORS.donationClaimed, pattern: true },
  ];

  return (
    <Panel className="xl:col-span-2">
      <PanelHeader
        title="Surplus distribution by business"
        description={ready ? `Across the network, ${salePct}% of listed surplus is allocated to discounted sale and ${donationPct}% to NGO donation.` : "Loading…"}
      />
      <div className="p-5 sm:p-6">
        {!ready ? (
          <div className="skeleton h-56 rounded-xl" />
        ) : (
          <>
            <ul className="space-y-4">
              {rows.map((r) => {
                const s = r.split;
                const segs = [
                  { v: s.saleCollected, c: "#C85F00" },
                  { v: s.saleReserved, c: CHANNEL_COLORS.sale },
                  { v: s.saleAllocated - s.saleCollected - s.saleReserved, c: CHANNEL_COLORS.saleReserved, p: true },
                  { v: s.donationReceived, c: CHANNEL_COLORS.handedOver },
                  { v: s.donationInProgress, c: CHANNEL_COLORS.donation },
                  { v: s.donationAllocated - s.donationReceived - s.donationInProgress, c: CHANNEL_COLORS.donationClaimed, p: true },
                ].filter((x) => x.v > 0);
                return (
                  <li key={r.id}>
                    <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[13px]">
                      <span className={cn("truncate font-semibold", r.id === ownId && "text-forest")}>
                        {r.name}
                        {r.id === ownId && <span className="ml-1.5 rounded bg-lime-soft px-1 py-px text-[10px] font-bold uppercase text-forest">You</span>}
                      </span>
                      <span className="shrink-0 text-xs text-muted tabular">
                        Sale <span className="font-semibold text-ink">{s.saleAllocated}</span> · Donation <span className="font-semibold text-ink">{s.donationAllocated}</span>
                      </span>
                    </div>
                    <div
                      className="flex h-3 gap-px overflow-hidden rounded-full bg-sand"
                      role="img"
                      aria-label={`${r.name}: ${s.saleAllocated} units for sale (${s.saleCollected} sold, ${s.saleReserved} reserved), ${s.donationAllocated} for donation (${s.donationReceived} received, ${s.donationInProgress} claimed)`}
                    >
                      {segs.map((x, i) => (
                        <span
                          key={i}
                          style={{
                            width: `${(x.v / Math.max(1, s.total)) * 100}%`,
                            backgroundColor: x.c,
                            backgroundImage: x.p ? "repeating-linear-gradient(135deg, rgb(255 255 255 / 0.35) 0 3px, transparent 3px 6px)" : undefined,
                          }}
                        />
                      ))}
                    </div>
                  </li>
                );
              })}
            </ul>
            <ul className="mt-5 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-line pt-4 text-xs text-muted">
              {legend.map((l) => (
                <li key={l.label} className="inline-flex items-center gap-1.5">
                  <span
                    className="size-2.5 rounded-sm"
                    style={{ backgroundColor: l.color, backgroundImage: l.pattern ? "repeating-linear-gradient(135deg, rgb(255 255 255 / 0.45) 0 2px, transparent 2px 4px)" : undefined }}
                    aria-hidden
                  />
                  {l.label}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </Panel>
  );
}

const QUICK = [
  { href: "/dashboard/donations/new", title: "List surplus", line: "Sell, donate or split a batch", icon: Plus, cls: "bg-forest text-white", tile: "bg-lime text-forest" },
  { href: "/dashboard/marketplace", title: "Marketplace", line: "What customers can reserve", icon: Store, cls: "bg-tangerine text-white", tile: "bg-white text-tangerine-dark" },
  { href: "/dashboard/matching", title: "Find an NGO", line: "Match the donated share", icon: HandHeart, cls: "bg-emerald text-white", tile: "bg-white text-emerald-dark" },
  { href: "/dashboard/tracking", title: "Track pickups", line: "Every handover in one list", icon: Truck, cls: "bg-coral text-white", tile: "bg-white text-coral-dark" },
];

/** Big, friendly shortcuts to the four main jobs. */
function QuickStart() {
  return (
    <nav aria-label="Quick actions" className="stagger mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      {QUICK.map((q) => (
        <Link
          key={q.href}
          href={q.href}
          className={cn("group flex items-center gap-3 rounded-3xl p-4 shadow-soft transition duration-200 hover:-translate-y-0.5 hover:shadow-lift sm:p-5", q.cls)}
        >
          <span className={cn("grid size-11 shrink-0 place-items-center rounded-full", q.tile)}>
            <q.icon className="size-5" aria-hidden />
          </span>
          <span className="min-w-0">
            <span className="block font-display text-base font-bold leading-tight sm:text-lg">{q.title}</span>
            <span className="hidden truncate text-xs opacity-80 sm:block">{q.line}</span>
          </span>
          <ArrowRight className="ml-auto hidden size-4 shrink-0 opacity-70 transition group-hover:translate-x-0.5 group-hover:opacity-100 md:block" aria-hidden />
        </Link>
      ))}
    </nav>
  );
}
