"use client";

import { MapPin, Navigation, ShoppingBag, Store, Timer, XCircle } from "lucide-react";
import { useMemo, useState } from "react";
import { MetricCard, PageHeader } from "@/components/dashboard/page-header";
import { useViewer } from "@/components/layout/viewer-context";
import { ReservationBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { FoodArt } from "@/components/ui/food-art";
import { EmptyState, Panel } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { useDemoState, useNow } from "@/lib/hooks";
import { collectBy } from "@/lib/inventory";
import { updateReservation } from "@/lib/services/donations";
import type { Donation, Reservation } from "@/lib/types";
import { cn, formatMoney, formatQuantity, timeLeftLabel } from "@/lib/utils";

type Row = { donation: Donation; reservation: Reservation };

export function MyReservations() {
  const { ready, donations } = useDemoState();
  const viewer = useViewer();
  const toast = useToast();
  const now = useNow();
  const [busy, setBusy] = useState<string | null>(null);

  const rows = useMemo<Row[]>(
    () =>
      donations
        .flatMap((d) => d.reservations.filter((r) => r.customerUserId && r.customerUserId === viewer?.id).map((r) => ({ donation: d, reservation: r })))
        .sort((a, b) => b.reservation.createdAt.localeCompare(a.reservation.createdAt)),
    [donations, viewer?.id],
  );
  const active = rows.filter((r) => r.reservation.status === "reserved");
  const past = rows.filter((r) => r.reservation.status !== "reserved");
  const saved = rows
    .filter((r) => r.reservation.status === "completed")
    .reduce((s, r) => s + r.reservation.quantity * Math.max(0, (r.donation.pricing?.originalPrice ?? 0) - r.reservation.unitPrice), 0);

  const cancel = async ({ donation, reservation }: Row) => {
    setBusy(reservation.id);
    const res = await updateReservation(donation.id, reservation.id, "cancelled");
    setBusy(null);
    if (!res.ok) {
      toast({ title: "Couldn't cancel", description: res.error, variant: "error" });
      return;
    }
    toast({ title: "Reservation cancelled", description: "The portions are back on sale for other customers.", variant: "info" });
  };

  const Card = ({ row }: { row: Row }) => {
    const { donation: d, reservation: r } = row;
    return (
      <li className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
        <FoodArt category={d.category} image={d.image} alt="" className="size-16 shrink-0 rounded-2xl" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-bold">{d.title}</p>
            <ReservationBadge status={r.status} />
          </div>
          {r.status === "reserved" && (
            <p
              className={cn(
                "mt-1 inline-flex items-center gap-1.5 rounded-lg px-2 py-0.5 text-xs font-semibold",
                new Date(collectBy(r, d)).getTime() - now < 10 * 60_000 ? "bg-danger-soft text-danger-ink" : "bg-warning-soft text-warning-ink",
              )}
            >
              <Timer className="size-3.5" aria-hidden /> Ready now · collect by {timeLeftLabel(collectBy(r, d), now)}
            </p>
          )}
          <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted">
            <Store className="size-3.5" aria-hidden /> {d.donor.name}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
            <span className="font-semibold text-ink">
              {formatQuantity(r.quantity, d.unit)} · {formatMoney(r.quantity * r.unitPrice)}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3" aria-hidden /> {d.pickup.address}, {d.pickup.area}
            </span>
            {r.status === "reserved" && (
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${d.pickup.lat},${d.pickup.lng}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-emerald hover:text-emerald-dark"
              >
                <Navigation className="size-3" aria-hidden /> Directions
              </a>
            )}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {r.status === "reserved" && (
            <>
              <div className="rounded-xl border border-dashed border-emerald/40 bg-lime-soft/40 px-3 py-1.5 text-center">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald">Pickup code</p>
                <p className="font-display text-lg font-extrabold tracking-widest">{r.code}</p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => cancel(row)} loading={busy === r.id} disabled={Boolean(busy)}>
                <XCircle aria-hidden /> Cancel
              </Button>
            </>
          )}
        </div>
      </li>
    );
  };

  return (
    <>
      <PageHeader
        title="My orders"
        description="Your food is ready as soon as you order. Show the pickup code at the counter, pay there, and collect before the timer runs out."
        actions={
          <ButtonLink href="/shop">
            <ShoppingBag aria-hidden /> Find more food
          </ButtonLink>
        }
      />
      <div className="stagger mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">
        <MetricCard accent label="Ready to pick up" value={active.length} icon={<ShoppingBag aria-hidden />} hint="Active reservations" />
        <MetricCard tone="green" label="Collected" value={rows.filter((r) => r.reservation.status === "completed").length} icon={<Store aria-hidden />} hint="Completed pickups" />
        <MetricCard tone="orange" label="You saved" value={formatMoney(saved)} icon={<Timer aria-hidden />} hint="Versus the original price" />
      </div>
      <Panel className="overflow-hidden">
        {!ready ? (
          <div className="space-y-3 p-5">
            {[0, 1].map((i) => (
              <div key={i} className="skeleton h-20 rounded-2xl" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState icon={<ShoppingBag aria-hidden />} title="No orders yet" description="Order discounted surplus food that is ready right now at local restaurants and bakeries." />
        ) : (
          <>
            {active.length > 0 && (
              <ul className="divide-y divide-line">
                {active.map((row) => (
                  <Card key={row.reservation.id} row={row} />
                ))}
              </ul>
            )}
            {past.length > 0 && (
              <>
                <p className="border-y border-line bg-ivory/60 px-5 py-2 text-xs font-semibold uppercase tracking-wider text-muted">Past</p>
                <ul className="divide-y divide-line">
                  {past.map((row) => (
                    <Card key={row.reservation.id} row={row} />
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </Panel>
    </>
  );
}
