"use client";

import { CheckCircle2, MapPin, Navigation, ShoppingBag, Timer } from "lucide-react";
import { useState } from "react";
import { QuantityStepper } from "@/components/donations/claim-dialog";
import { PriceTag } from "@/components/donations/inventory-parts";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { FoodArt } from "@/components/ui/food-art";
import { useViewer } from "@/components/layout/viewer-context";
import { useToast } from "@/components/ui/toast";
import { MAX_RESERVATION_PER_ORDER, PICKUP_HOLD_MINUTES } from "@/lib/constants";
import { collectBy, getInventory, saleOpen } from "@/lib/inventory";
import { reserveSale } from "@/lib/services/donations";
import type { Donation, Reservation } from "@/lib/types";
import { formatMoney, formatQuantity, timeLeftLabel } from "@/lib/utils";

/** Customer order for immediate pickup. No online payment — customers pay at the counter. */
export function ReserveDialog({ donation, open, onClose }: { donation: Donation; open: boolean; onClose: () => void }) {
  const toast = useToast();
  const inv = getInventory(donation);
  const max = Math.min(inv.saleAvailable, MAX_RESERVATION_PER_ORDER);
  const [qty, setQty] = useState(Math.min(2, Math.max(1, max)));
  const viewer = useViewer();
  const signedInCustomer = viewer?.role === "customer";
  const [name, setName] = useState(viewer?.role === "customer" ? viewer.name : "");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState<Reservation | null>(null);
  const pricing = donation.pricing!;
  const canReserve = saleOpen(donation) && max > 0;

  const close = () => {
    if (loading) return;
    setDone(null);
    setError(null);
    onClose();
  };

  const submit = async () => {
    if (!name.trim()) {
      setError("Enter a name for the reservation.");
      return;
    }
    setError(null);
    setLoading(true);
    const res = await reserveSale(donation.id, { customerName: name, quantity: qty });
    setLoading(false);
    if (!res.ok) {
      toast({ title: "Couldn't reserve", description: res.error, variant: "error" });
      return;
    }
    setDone(res.data.reservation);
    toast({
      title: "Order placed — head over now",
      description: `Show code ${res.data.reservation.code} at ${donation.donor.name}. Collect within ${PICKUP_HOLD_MINUTES} minutes.`,
      variant: "success",
    });
  };

  if (done) {
    return (
      <Dialog
        open={open}
        onClose={close}
        title="Your food is ready — go pick it up"
        description="Show this code at the counter and pay there. It's also saved under My orders."
        icon={
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-lime text-forest">
            <CheckCircle2 className="size-5" aria-hidden />
          </span>
        }
        footer={<Button onClick={close}>Done</Button>}
      >
        <div className="rounded-2xl border border-dashed border-emerald/40 bg-lime-soft/40 p-5 text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald">Pickup code</p>
          <p className="mt-1 font-display text-3xl font-extrabold tracking-widest">{done.code}</p>
          <p className="mt-2 text-sm text-muted">
            {formatQuantity(done.quantity, donation.unit)} · {formatMoney(done.quantity * done.unitPrice)} due at pickup
          </p>
        </div>
        <p className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-warning-soft px-3 py-2.5 text-sm font-semibold text-warning-ink">
          <Timer className="size-4" aria-hidden /> Collect by {timeLeftLabel(collectBy(done, donation))}
        </p>
        <dl className="mt-4 space-y-2 pb-2 text-sm">
          <div className="flex items-center gap-2">
            <MapPin className="size-4 text-subtle" aria-hidden />
            <dt className="sr-only">Pickup at</dt>
            <dd>
              {donation.donor.name} · {donation.pickup.address}, {donation.pickup.area}
            </dd>
          </div>
          <div className="flex items-center gap-2">
            <Navigation className="size-4 text-subtle" aria-hidden />
            <dt className="sr-only">Directions</dt>
            <dd>
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${donation.pickup.lat},${donation.pickup.lng}`}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-emerald hover:text-emerald-dark"
              >
                Get directions →
              </a>
            </dd>
          </div>
          <p className="pt-1 text-xs text-muted">Not collected in time? The order is released automatically so the food still goes to someone.</p>
        </dl>
      </Dialog>
    );
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Order for pickup now"
      description={`Get your pickup code instantly and collect within ${PICKUP_HOLD_MINUTES} minutes. Pay at the counter.`}
      icon={
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-tangerine-soft text-tangerine-dark">
          <ShoppingBag className="size-5" aria-hidden />
        </span>
      }
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={submit} loading={loading} disabled={!canReserve}>
            Get pickup code · {formatMoney(qty * pricing.discountedPrice)}
          </Button>
        </>
      }
    >
      <div className="flex gap-3 pb-1">
        <FoodArt category={donation.category} image={donation.image} alt="" className="size-16 shrink-0 rounded-xl" />
        <div className="min-w-0">
          <p className="font-semibold leading-snug">{donation.title}</p>
          <p className="text-[13px] text-muted">{donation.donor.name}</p>
          <PriceTag pricing={pricing} size="sm" className="mt-1" />
        </div>
      </div>
      {canReserve ? (
        <div className="mt-4 space-y-4 pb-2">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line p-3.5">
            <div>
              <p className="text-sm font-semibold">Quantity</p>
              <p className="text-xs text-muted">
                {formatQuantity(inv.saleAvailable, donation.unit)} available · max {max} per order
              </p>
            </div>
            <QuantityStepper value={qty} min={1} max={max} onChange={setQty} label="Portions to reserve" size="lg" />
          </div>
          {!signedInCustomer && (
            <Field label="Name for pickup" required error={error ?? undefined}>
              {(p) => <Input {...p} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Ayesha Khan" autoComplete="name" />}
            </Field>
          )}
          <div className="rounded-xl bg-lime-soft/50 px-3.5 py-3 text-sm">
            <p className="flex items-center gap-1.5 font-semibold text-forest">
              <MapPin className="size-4" aria-hidden /> Ready now at {donation.donor.name}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              {donation.pickup.address}, {donation.pickup.area} · held for {PICKUP_HOLD_MINUTES} min after you order · sale open until {timeLeftLabel(pricing.pickupDeadline)}
            </p>
          </div>
        </div>
      ) : (
        <p className="mt-4 rounded-lg bg-danger-soft px-3 py-2 pb-2 text-sm text-danger-ink">This item is sold out or its pickup window has closed.</p>
      )}
    </Dialog>
  );
}
