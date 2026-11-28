"use client";

import { ArrowUpRight, HandHeart, PackageCheck, Route, ShoppingBag, Truck } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { MetricCard, MetricSkeletons, PageHeader } from "@/components/dashboard/page-header";
import { ClaimBadge, DemoBadge, ReservationBadge } from "@/components/ui/badge";
import { FoodArt } from "@/components/ui/food-art";
import { EmptyState, Panel, SegmentedControl } from "@/components/ui/primitives";
import { OPEN_CLAIM } from "@/lib/constants";
import { useDemoState, useNow } from "@/lib/hooks";
import { isExpired } from "@/lib/inventory";
import type { Donation, DonationClaim, Reservation } from "@/lib/types";
import { cn, formatMoney, formatQuantity, formatRelative } from "@/lib/utils";

type Channel = "all" | "sale" | "donation";
type State = "pending" | "done" | "closed" | "all";

interface Row {
  key: string;
  donation: Donation;
  channel: "sale" | "donation";
  party: string;
  quantity: number;
  state: Exclude<State, "all">;
  updatedAt: string;
  reservation?: Reservation;
  claim?: DonationClaim;
  overdue: boolean;
}

export function TrackingView() {
  const { ready, donations, ngos } = useDemoState();
  const now = useNow();
  const [channel, setChannel] = useState<Channel>("all");
  const [state, setState] = useState<State>("pending");

  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [];
    for (const d of donations) {
      for (const r of d.reservations) {
        const deadline = d.pricing ? new Date(d.pricing.pickupDeadline).getTime() : Infinity;
        out.push({
          key: r.id,
          donation: d,
          channel: "sale",
          party: r.customerName,
          quantity: r.quantity,
          state: r.status === "reserved" ? "pending" : r.status === "completed" ? "done" : "closed",
          updatedAt: r.updatedAt,
          reservation: r,
          overdue: r.status === "reserved" && deadline < now,
        });
      }
      for (const c of d.claims) {
        out.push({
          key: c.id,
          donation: d,
          channel: "donation",
          party: ngos.find((n) => n.id === c.ngoId)?.name ?? "Unknown organization",
          quantity: c.status === "received" ? c.receivedQuantity ?? c.quantity : c.quantity,
          state: OPEN_CLAIM.includes(c.status) ? "pending" : c.status === "received" ? "done" : "closed",
          updatedAt: c.updatedAt,
          claim: c,
          overdue: OPEN_CLAIM.includes(c.status) && c.status !== "picked_up" && isExpired(d, now),
        });
      }
    }
    return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [donations, ngos, now]);

  const filtered = rows.filter((r) => (channel === "all" || r.channel === channel) && (state === "all" || r.state === state));
  const pendingPickups = rows.filter((r) => r.state === "pending");
  const completed = rows.filter((r) => r.state === "done");

  return (
    <>
      <PageHeader
        eyebrow={<DemoBadge />}
        title="Tracking"
        description="Every handover in one place — customer pickups from the sale channel and NGO collections from the donation channel."
      />

      {!ready ? (
        <MetricSkeletons />
      ) : (
        <div className="stagger grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <MetricCard accent label="Pending pickups" value={pendingPickups.length} icon={<Truck aria-hidden />} hint="Reserved or claimed, not yet handed over" />
          <MetricCard tone="orange" label="Customer pickups due" value={pendingPickups.filter((r) => r.channel === "sale").length} icon={<ShoppingBag aria-hidden />} hint="Open reservations" />
          <MetricCard tone="green" label="NGO collections due" value={pendingPickups.filter((r) => r.channel === "donation").length} icon={<HandHeart aria-hidden />} hint="Offered, accepted or in transit" />
          <MetricCard tone="sky" label="Completed handovers" value={completed.length} icon={<PackageCheck aria-hidden />} hint="Collected by customers or received by NGOs" />
        </div>
      )}

      <Panel className="mt-6 overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <SegmentedControl
            label="Channel"
            value={channel}
            onChange={setChannel}
            options={[
              { value: "all", label: "All channels" },
              { value: "sale", label: "Sales" },
              { value: "donation", label: "Donations" },
            ]}
          />
          <SegmentedControl
            label="State"
            value={state}
            onChange={setState}
            options={[
              { value: "pending", label: "Pending" },
              { value: "done", label: "Completed" },
              { value: "closed", label: "Cancelled / declined" },
              { value: "all", label: "All" },
            ]}
          />
        </div>
        {!ready ? (
          <div className="space-y-3 p-6">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="skeleton h-14 rounded-xl" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={<Route aria-hidden />} title="No handovers here" description="Try another channel or state filter." />
        ) : (
          <ul className="divide-y divide-line">
            {filtered.map((r) => (
              <li key={r.key}>
                <Link href={`/dashboard/donations/${r.donation.id}`} className="group flex items-center gap-3 px-4 py-3.5 transition hover:bg-ivory/70 sm:px-6">
                  <FoodArt category={r.donation.category} image={r.donation.image} alt="" className="size-11 shrink-0 rounded-lg" />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                      <span className="truncate">{r.donation.title}</span>
                      <span
                        className={cn(
                          "rounded px-1.5 py-px text-[10px] font-bold uppercase tracking-wide",
                          r.channel === "sale" ? "bg-tangerine-soft text-tangerine-dark" : "bg-mint text-emerald-dark",
                        )}
                      >
                        {r.channel === "sale" ? "Sale" : "Donation"}
                      </span>
                    </p>
                    <p className="mt-0.5 truncate text-xs text-muted tabular">
                      {r.party} · {formatQuantity(r.quantity, r.donation.unit)}
                      {r.reservation && ` · ${formatMoney(r.reservation.quantity * r.reservation.unitPrice)} · ${r.reservation.code}`}
                      {r.claim && " · free"} · {r.donation.donor.name}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    {r.reservation ? <ReservationBadge status={r.reservation.status} /> : r.claim ? <ClaimBadge status={r.claim.status} /> : null}
                    <span className={cn("text-[11px] tabular", r.overdue ? "font-semibold text-danger-ink" : "text-subtle")}>
                      {r.overdue ? "Overdue" : formatRelative(r.updatedAt, now)}
                    </span>
                  </div>
                  <ArrowUpRight className="hidden size-4 shrink-0 text-subtle transition group-hover:text-ink sm:block" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
