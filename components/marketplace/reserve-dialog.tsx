"use client";

import { CheckCircle2, MapPin, ShoppingBag, Timer } from "lucide-react";
import { useState } from "react";
import { QuantityStepper } from "@/components/donations/claim-dialog";
import { PriceTag } from "@/components/donations/inventory-parts";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { FoodArt } from "@/components/ui/food-art";
import { useToast } from "@/components/ui/toast";
import { MAX_RESERVATION_PER_ORDER } from "@/lib/constants";
import { getInventory, saleOpen } from "@/lib/inventory";
import { reserveSale } from "@/lib/services/donations";
import type { Donation, Reservation } from "@/lib/types";
import { formatDateTime, formatMoney, formatQuantity, formatRelative } from "@/lib/utils";

/** Simulated customer reservation. No payment is taken — customers pay at pickup. */
export function ReserveDialog({ donation, open, onClose }: { donation: Donation; open: boolean; onClose: () => void }) {
  const toast = useToast();
  const inv = getInventory(donation);
  const max = Math.min(inv.saleAvailable, MAX_RESERVATION_PER_ORDER);
  const [qty, setQty] = useState(Math.min(2, Math.max(1, max)));
  const [name, setName] = useState("");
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
      title: "Portions reserved",
      description: `${formatQuantity(qty, donation.unit)} of ${donation.title} held under code ${res.data.reservation.code}.`,
      variant: "success",
    });
  };

  if (done) {
    return (
      <Dialog
        open={open}
        onClose={close}
        title="Reservation confirmed"
        description="Show this code at the counter. Pay when you collect — no payment is taken in the demo."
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
        <dl className="mt-4 space-y-2 pb-2 text-sm">
          <div className="flex items-center gap-2">
            <MapPin className="size-4 text-subtle" aria-hidden />
            <dt className="sr-only">Pickup at</dt>
            <dd>
              {donation.donor.name} · {donation.pickup.address}, {donation.pickup.area}
            </dd>
          </div>
          <div className="flex items-center gap-2">
            <Timer className="size-4 text-subtle" aria-hidden />
            <dt className="sr-only">Collect by</dt>
            <dd>Collect by {formatDateTime(pricing.pickupDeadline)}</dd>
          </div>
        </dl>
      </Dialog>
    );
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Reserve portions"
      description="Reservations are simulated — pay at pickup, nothing is charged online."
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
            Reserve {formatQuantity(qty, donation.unit)} · {formatMoney(qty * pricing.discountedPrice)}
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
          <Field label="Name for pickup" required error={error ?? undefined}>
            {(p) => <Input {...p} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Ayesha Khan" autoComplete="name" />}
          </Field>
          <p className="flex items-center gap-1.5 text-xs text-muted">
            <Timer className="size-3.5" aria-hidden /> Collect by {formatDateTime(pricing.pickupDeadline)} ({formatRelative(pricing.pickupDeadline)})
          </p>
        </div>
      ) : (
        <p className="mt-4 rounded-lg bg-danger-soft px-3 py-2 pb-2 text-sm text-danger-ink">This item is sold out or past its pickup deadline.</p>
      )}
    </Dialog>
  );
}
