"use client";

import { Banknote, CheckCircle2, ChevronDown, Clock, Download, FileSpreadsheet, FlaskConical, HandHeart, Info, Leaf, PackageCheck, Percent, Printer, ShoppingBag, Store, Target, Truck, Utensils, XCircle } from "lucide-react";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { MetricCard, MetricSkeletons, PageHeader } from "@/components/dashboard/page-header";
import { DemoBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { Popover } from "@/components/ui/popover";
import { Panel, PanelHeader, SegmentedControl } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { CATEGORY_META, CHANNEL_COLORS, COMMISSION_OPTIONS, KG_PER_MEAL, LISTING_STATUS_META, RESERVATION_META } from "@/lib/constants";
import { buildImpactReportCsv, impactExportFilename } from "@/lib/export";
import { useDemoState, useNow } from "@/lib/hooks";
import { type ImpactScope, categoryBreakdown, channelSplit, computeCharity, computeCommercial, computeImpact, scoped, weeklyActivity } from "@/lib/impact";
import { listingStatus } from "@/lib/inventory";
import { setCommissionRate } from "@/lib/services/profile";
import type { ListingStatus, ReservationStatus } from "@/lib/types";
import { formatMoney, formatNumber, formatPercent } from "@/lib/utils";

const tooltipStyle = {
  borderRadius: 12,
  border: "1px solid #E5E9E2",
  boxShadow: "0 8px 24px -6px rgb(23 35 31 / 0.18)",
  fontSize: 12,
  padding: "8px 12px",
};


function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function filenameFromDisposition(header: string | null, fallback: string) {
  const match = header?.match(/filename="?([^";]+)"?/i);
  return match?.[1] || fallback;
}

export function ImpactReport() {
  const { ready, backend, donations, ngos, profile, preferences } = useDemoState();
  const rate = preferences.business.commissionRate;
  const now = useNow(60_000);
  const toast = useToast();
  const [scope, setScope] = useState<ImpactScope>("network");
  const [exporting, setExporting] = useState(false);

  const exportCsv = async () => {
    setExporting(true);
    try {
      const fallbackName = impactExportFilename(scope);
      if (backend === "supabase") {
        const res = await fetch(`/api/impact/export?scope=${encodeURIComponent(scope)}&rate=${encodeURIComponent(String(rate))}`, {
          cache: "no-store",
        });
        if (!res.ok) {
          const errJson = (await res.json().catch(() => null)) as { error?: string } | null;
          throw new Error(errJson?.error ?? `Export failed (${res.status}).`);
        }
        const blob = await res.blob();
        const filename = filenameFromDisposition(res.headers.get("content-disposition"), fallbackName);
        triggerDownload(blob, filename);
        toast({ title: "CSV report downloaded", description: `${filename} generated from live database.`, variant: "success" });
      } else {
        const csv = buildImpactReportCsv({ donations, ngos, profile, commissionRate: rate, scope });
        triggerDownload(new Blob([csv], { type: "text/csv;charset=utf-8;" }), fallbackName);
        toast({ title: "CSV report downloaded", description: `${fallbackName} saved.`, variant: "success" });
      }
    } catch (err) {
      toast({
        title: "Couldn't export report",
        description: err instanceof Error ? err.message : "Unexpected error while exporting CSV.",
        variant: "error",
      });
    } finally {
      setExporting(false);
    }
  };

  const printReport = () => {
    window.requestAnimationFrame(() => window.print());
  };

  const metrics = useMemo(() => computeImpact(donations, ngos, scope), [donations, ngos, scope]);
  const weeks = useMemo(() => weeklyActivity(donations, scope, now), [donations, scope, now]);
  const categories = useMemo(() => categoryBreakdown(donations, scope), [donations, scope]);
  const commercial = useMemo(() => computeCommercial(donations, rate, scope), [donations, rate, scope]);
  const charity = useMemo(() => computeCharity(donations, scope, now), [donations, scope, now]);
  const split = useMemo(() => channelSplit(scoped(donations, scope), now), [donations, scope, now]);
  const transactions = useMemo(() => {
    const list = scoped(donations, scope).flatMap((d) => d.reservations);
    return (Object.keys(RESERVATION_META) as ReservationStatus[]).map((s) => {
      const rows = list.filter((r) => r.status === s);
      return { status: s, count: rows.length, portions: rows.reduce((a, r) => a + r.quantity, 0), value: rows.reduce((a, r) => a + r.quantity * r.unitPrice, 0) };
    });
  }, [donations, scope]);
  const pipeline = useMemo(() => {
    const list = scoped(donations, scope);
    return (Object.keys(LISTING_STATUS_META) as ListingStatus[])
      .map((s) => ({ status: s, label: LISTING_STATUS_META[s].label, color: LISTING_STATUS_META[s].chart, count: list.filter((d) => listingStatus(d, now) === s).length }))
      .filter((p) => p.count > 0);
  }, [donations, scope, now]);
  const pipelineTotal = pipeline.reduce((sum, p) => sum + p.count, 0) || 1;

  const lastTwo = weeks.slice(-3, -1);
  const trend = lastTwo.length === 2 && lastTwo[0].meals ? (lastTwo[1].meals - lastTwo[0].meals) / lastTwo[0].meals : 0;

  return (
    <>
      <PageHeader
        eyebrow={<DemoBadge label={backend === "supabase" ? "Live database report" : "Demo data · illustrative only"} />}
        title="Impact & Revenue"
        description="Both sides of every batch: revenue recovered from discounted sales, and food handed to NGOs for free."
        actions={
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <SegmentedControl
              label="Report scope"
              value={scope}
              onChange={setScope}
              options={[
                { value: "network", label: "Network" },
                { value: "account", label: "My organization" },
              ]}
            />
            <Popover
              role="menu"
              label="Export report"
              className="w-64 p-1.5"
              trigger={({ toggle, ...aria }) => (
                <Button variant="secondary" onClick={toggle} loading={exporting} disabled={!ready} {...aria}>
                  <Download aria-hidden /> Export <ChevronDown className="size-3.5 text-muted" aria-hidden />
                </Button>
              )}
            >
              {(close) => (
                <>
                  <button
                    role="menuitem"
                    type="button"
                    disabled={exporting}
                    onClick={() => {
                      close();
                      void exportCsv();
                    }}
                    className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition hover:bg-sand focus:bg-sand focus:outline-none"
                  >
                    <FileSpreadsheet className="mt-0.5 size-4 shrink-0 text-emerald" aria-hidden />
                    <span>
                      <span className="block text-sm font-semibold text-ink">Download CSV report</span>
                      <span className="block text-xs text-muted">Sales, commissions, NGO claims &amp; batches</span>
                    </span>
                  </button>
                  <button
                    role="menuitem"
                    type="button"
                    onClick={() => {
                      close();
                      printReport();
                    }}
                    className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition hover:bg-sand focus:bg-sand focus:outline-none"
                  >
                    <Printer className="mt-0.5 size-4 shrink-0 text-forest" aria-hidden />
                    <span>
                      <span className="block text-sm font-semibold text-ink">Print / Save as PDF</span>
                      <span className="block text-xs text-muted">Clean printable summary &amp; charts</span>
                    </span>
                  </button>
                </>
              )}
            </Popover>
          </div>
        }
      />

      <p className="mb-4 hidden text-xs text-muted print:block">
        Scope: {scope === "account" ? profile.organization.name : "Network (all organizations)"} · Commission: {Math.round(rate * 100)}% · Generated{" "}
        {new Date(now).toLocaleString()}
      </p>

      <div className="mb-6 flex gap-3 rounded-xl border border-line bg-white px-4 py-3 text-[13px] text-muted">
        <FlaskConical className="mt-0.5 size-4 shrink-0 text-emerald" aria-hidden />
        <p>
          Revenue figures come only from demo reservation records — a reservation is not revenue until it is collected. Charitable figures combine an eight-week
          fictional baseline with NGO receipts confirmed in this browser session. None of this is real-world data. Food weight is estimated at {KG_PER_MEAL} kg per
          meal-equivalent.
        </p>
      </div>

      {/* Commercial */}
      <section aria-labelledby="commercial-heading" className="mb-8">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 id="commercial-heading" className="flex items-center gap-2 text-lg font-bold">
              <Store className="size-5 text-tangerine-dark" aria-hidden /> Commercial · discounted sales
            </h2>
            <p className="text-[13px] text-muted">Reserved, completed and cancelled sales are kept separate.</p>
          </div>
          <label className="flex items-center gap-2 text-[13px] text-muted">
            Illustrative commission
            <div className="w-24">
              <Select aria-label="Illustrative platform commission rate" value={String(rate)} onChange={(e) => setCommissionRate(Number(e.target.value))}>
                {COMMISSION_OPTIONS.map((o) => (
                  <option key={o} value={o}>
                    {Math.round(o * 100)}%
                  </option>
                ))}
              </Select>
            </div>
          </label>
        </div>
        {!ready ? (
          <MetricSkeletons />
        ) : (
          <div className="stagger grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <MetricCard accent label="Gross completed sales" value={formatMoney(commercial.grossCompleted)} icon={<Banknote aria-hidden />} hint={`${commercial.completedSales} collected orders · ${formatNumber(commercial.portionsSold)} portions sold`} />
            <MetricCard tone="sun" label={`Platform commission (${Math.round(rate * 100)}%)`} value={formatMoney(commercial.commission)} icon={<Percent aria-hidden />} hint="Proposed example rate — not an established commercial rate" />
            <MetricCard tone="orange" label="Estimated net proceeds" value={formatMoney(commercial.netProceeds)} icon={<CheckCircle2 aria-hidden />} hint="To businesses, before other costs" />
            <MetricCard tone="pink" label="Open reservations" value={commercial.activeReservations} icon={<ShoppingBag aria-hidden />} hint={`${formatMoney(commercial.reservedValue)} reserved — not counted as revenue`} />
          </div>
        )}
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <Panel>
            <PanelHeader title="Sales transactions by status" description="Reservation records in this demo session" />
            <div className="overflow-x-auto px-5 pb-5 pt-3 sm:px-6">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-xs text-muted">
                    <th scope="col" className="py-2 font-semibold">Status</th>
                    <th scope="col" className="py-2 text-right font-semibold">Orders</th>
                    <th scope="col" className="py-2 text-right font-semibold">Portions</th>
                    <th scope="col" className="py-2 text-right font-semibold">Value</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((t) => (
                    <tr key={t.status} className="border-b border-line/60 last:border-0">
                      <td className="py-2.5">
                        <span className="inline-flex items-center gap-2">
                          <span className="size-2.5 rounded-full" style={{ backgroundColor: RESERVATION_META[t.status].chart }} aria-hidden />
                          {RESERVATION_META[t.status].label}
                          <span className="text-xs text-subtle">{t.status === "completed" ? "· revenue" : t.status === "reserved" ? "· pending" : "· not charged"}</span>
                        </span>
                      </td>
                      <td className="py-2.5 text-right tabular">{t.count}</td>
                      <td className="py-2.5 text-right tabular">{formatNumber(t.portions)}</td>
                      <td className="py-2.5 text-right font-semibold tabular">{formatMoney(t.value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-3 text-xs text-subtle">
                Example: a completed sale of {formatMoney(1000)} shows an illustrative commission of {formatMoney(1000 * rate)} and net proceeds of {formatMoney(1000 * (1 - rate))}{" "}
                before other costs. Refunds don&apos;t apply — customers pay at pickup, so cancelled reservations are never charged.
              </p>
            </div>
          </Panel>
          <Panel>
            <PanelHeader title="Where the surplus went" description="Allocated units by channel and outcome" />
            <div className="space-y-5 p-5 sm:p-6">
              <OutcomeBar
                label="Sale allocation"
                total={split.saleAllocated}
                parts={[
                  { label: "Sold", value: split.saleCollected, color: "#C85F00" },
                  { label: "Reserved", value: split.saleReserved, color: CHANNEL_COLORS.sale },
                  { label: "Open or unsold", value: split.saleAllocated - split.saleCollected - split.saleReserved, color: CHANNEL_COLORS.saleReserved },
                ]}
              />
              <OutcomeBar
                label="Donation allocation"
                total={split.donationAllocated}
                parts={[
                  { label: "Received", value: split.donationReceived, color: CHANNEL_COLORS.handedOver },
                  { label: "With NGOs", value: split.donationInProgress, color: CHANNEL_COLORS.donation },
                  { label: "Open or unclaimed", value: split.donationAllocated - split.donationReceived - split.donationInProgress, color: CHANNEL_COLORS.donationClaimed },
                ]}
              />
              <p className="text-xs text-muted">
                Customers saved {formatMoney(commercial.customerSavings)} versus regular prices on completed sales.
              </p>
            </div>
          </Panel>
        </div>
      </section>

      {/* Charitable */}
      <section aria-labelledby="charity-heading" className="mb-6">
        <h2 id="charity-heading" className="mb-1 flex items-center gap-2 text-lg font-bold">
          <HandHeart className="size-5 text-emerald" aria-hidden /> Charitable · NGO donations
        </h2>
        <p className="mb-3 text-[13px] text-muted">Accepting is not completion: only NGO-confirmed receipts count as received.</p>
        {!ready ? (
          <MetricSkeletons />
        ) : (
          <div className="stagger grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
            <MetricCard tone="green" label="Allocated for donation" value={formatNumber(charity.allocatedForDonation)} icon={<HandHeart aria-hidden />} hint="Units set aside on live and past batches" />
            <MetricCard tone="green" label="Donations accepted" value={charity.acceptedClaims} icon={<CheckCircle2 aria-hidden />} hint={`${charity.awaitingNgo} offer${charity.awaitingNgo === 1 ? "" : "s"} awaiting a response`} />
            <MetricCard tone="sky" label="Pickups completed" value={charity.pickupsCompleted} icon={<Truck aria-hidden />} hint="Pickup confirmed by NGOs" />
            <MetricCard tone="green" label="Received & confirmed" value={formatNumber(charity.receivedQuantity)} icon={<PackageCheck aria-hidden />} hint="Units confirmed on receipt" />
            <MetricCard
              label="Pending / failed"
              value={
                <>
                  {charity.pendingCollections}
                  <span className="mx-1 text-base font-bold text-muted">/</span>
                  {charity.failedCollections}
                </>
              }
              icon={charity.failedCollections ? <XCircle aria-hidden /> : <Clock aria-hidden />}
              hint="Open collections / released or missed"
            />
          </div>
        )}
      </section>

      {!ready ? (
        <MetricSkeletons />
      ) : (
        <div className="stagger grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <MetricCard
            accent
            label="Meals donated"
            value={formatNumber(metrics.mealsDonated)}
            icon={<Utensils aria-hidden />}
            hint={trend ? `${trend > 0 ? "+" : ""}${formatPercent(trend)} vs. previous week` : "Meal-equivalents delivered"}
          />
          <MetricCard
            label="Food rescued"
            value={
              <>
                {formatNumber(metrics.foodRescuedKg)}
                <span className="ml-1 text-base font-bold text-muted">kg</span>
              </>
            }
            icon={<Leaf aria-hidden />}
            hint="Kept out of landfill (estimate)"
          />
          <MetricCard tone="sky" label="Completed deliveries" value={formatNumber(metrics.completedDeliveries)} icon={<CheckCircle2 aria-hidden />} hint="Picked up and distributed" />
          <MetricCard tone="pink" label="Success rate" value={formatPercent(metrics.successRate, 1)} icon={<Target aria-hidden />} hint="Delivered ÷ (delivered + cancelled)" />
        </div>
      )}

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Panel className="xl:col-span-2">
          <PanelHeader title="Donation activity over time" description="Meals received by NGOs per week · last 8 weeks plus this week" />
          <div className="h-72 px-2 pb-4 pt-6 sm:px-4">
            {ready && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeks} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="#EEF0EA" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#8C958F" }} dy={8} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#8C958F" }} width={44} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${formatNumber(Number(v))} meals`, "Delivered"]} cursor={{ fill: "#F1EFE7" }} />
                  <Bar dataKey="meals" radius={[6, 6, 0, 0]} maxBarSize={44}>
                    {weeks.map((w, i) => (
                      <Cell key={w.weekStart} fill={i === weeks.length - 1 ? "#C9F36A" : "#16845B"} stroke={i === weeks.length - 1 ? "#123D32" : "none"} strokeDasharray="4 3" />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
          <p className="border-t border-line px-6 py-3 text-xs text-muted">
            Lime bar: “This week” counts only deliveries completed in the current demo session, so it is partial.
          </p>
        </Panel>

        <Panel>
          <PanelHeader title="Food-category breakdown" description="Share of meals delivered" />
          <div className="px-5 pb-5 sm:px-6">
            <div className="relative mx-auto h-48 w-48">
              {ready && (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={categories} dataKey="meals" nameKey="category" innerRadius={58} outerRadius={88} paddingAngle={2} stroke="none">
                      {categories.map((c) => (
                        <Cell key={c.category} fill={CATEGORY_META[c.category].chart} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(v, _n, item) => [`${formatNumber(Number(v))} meals`, CATEGORY_META[(item.payload as { category: keyof typeof CATEGORY_META }).category].label]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}
              <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                <div>
                  <p className="font-display text-xl font-extrabold tabular">{formatNumber(metrics.mealsDonated)}</p>
                  <p className="text-[11px] text-muted">meals</p>
                </div>
              </div>
            </div>
            <ul className="mt-4 space-y-2">
              {categories.map((c) => (
                <li key={c.category} className="flex items-center gap-2.5 text-[13px]">
                  <span className="size-2.5 rounded-sm" style={{ backgroundColor: CATEGORY_META[c.category].chart }} aria-hidden />
                  <span className="flex-1 text-ink/85">{CATEGORY_META[c.category].label}</span>
                  <span className="text-muted tabular">{formatNumber(c.meals)}</span>
                  <span className="w-11 text-right font-semibold tabular">{formatPercent(c.share)}</span>
                </li>
              ))}
            </ul>
          </div>
        </Panel>

        <Panel className="xl:col-span-2">
          <PanelHeader title="Received vs. released" description="Weekly count of closed NGO collections" />
          <div className="h-64 px-2 pb-4 pt-6 sm:px-4">
            {ready && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeks} margin={{ top: 8, right: 16, left: 0, bottom: 0 }} barGap={4}>
                  <CartesianGrid vertical={false} stroke="#EEF0EA" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#8C958F" }} dy={8} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#8C958F" }} width={32} allowDecimals={false} />
                  <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "#F1EFE7" }} />
                  <Bar dataKey="deliveries" name="Delivered" fill="#123D32" radius={[4, 4, 0, 0]} maxBarSize={22} />
                  <Bar dataKey="cancelled" name="Cancelled" fill="#E9A23B" radius={[4, 4, 0, 0]} maxBarSize={22} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="flex gap-5 border-t border-line px-6 py-3 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-forest" aria-hidden /> Delivered</span>
            <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-warning" aria-hidden /> Cancelled</span>
          </div>
        </Panel>

        <Panel>
          <PanelHeader title="Listing pipeline" description="Batches in this demo session by status" />
          <div className="p-5 sm:p-6">
            <div className="flex h-3 overflow-hidden rounded-full bg-sand" role="img" aria-label={pipeline.map((p) => `${p.label}: ${p.count}`).join(", ")}>
              {pipeline.map((p) =>
                p.count ? <span key={p.status} style={{ width: `${(p.count / pipelineTotal) * 100}%`, backgroundColor: p.color }} /> : null,
              )}
            </div>
            <ul className="mt-5 space-y-2.5">
              {pipeline.map((p) => (
                <li key={p.status} className="flex items-center gap-2.5 text-[13px]">
                  <span className="size-2.5 rounded-full" style={{ backgroundColor: p.color }} aria-hidden />
                  <span className="flex-1">{p.label}</span>
                  <span className="font-semibold tabular">{p.count}</span>
                </li>
              ))}
            </ul>
            <p className="mt-5 flex gap-2 text-xs text-muted">
              <Info className="size-3.5 shrink-0" aria-hidden /> Updates instantly as customers reserve and NGOs accept, collect and confirm receipt.
            </p>
          </div>
        </Panel>
      </div>
    </>
  );
}

function OutcomeBar({ label, total, parts }: { label: string; total: number; parts: { label: string; value: number; color: string }[] }) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between text-[13px]">
        <span className="font-semibold">{label}</span>
        <span className="text-xs text-muted tabular">{formatNumber(total)} units</span>
      </div>
      <div className="flex h-3 gap-px overflow-hidden rounded-full bg-sand" role="img" aria-label={`${label}: ${parts.map((p) => `${p.label} ${p.value}`).join(", ")}`}>
        {parts.map((p) => (p.value > 0 ? <span key={p.label} style={{ width: `${(p.value / Math.max(1, total)) * 100}%`, backgroundColor: p.color }} /> : null))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        {parts.map((p) => (
          <li key={p.label} className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ backgroundColor: p.color }} aria-hidden />
            {p.label} <span className="font-semibold text-ink tabular">{formatNumber(Math.max(0, p.value))}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
