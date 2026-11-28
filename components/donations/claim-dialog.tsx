"use client";

import { BadgeCheck, Check, Hand, Info, Minus, Plus, Snowflake, TriangleAlert } from "lucide-react";
import { useMemo, useState } from "react";
import { VerificationBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { CATEGORY_META, OPEN_CLAIM, STORAGE_META, UNIT_META } from "@/lib/constants";
import { useDemoState } from "@/lib/hooks";
import { getInventory } from "@/lib/inventory";
import { claimDonation } from "@/lib/services/donations";
import { activeLoadByNgo } from "@/lib/services/ngos";
import type { Donation } from "@/lib/types";
import { cn, distanceKm, formatQuantity } from "@/lib/utils";

/**
 * Lets the demo user act as an NGO and accept part or all of a batch's
 * DONATION allocation. The sale portion is never shown or offered here.
 */
export function ClaimDialog({ donation, open, onClose }: { donation: Donation; open: boolean; onClose: () => void }) {
  const { ngos, donations } = useDemoState();
  const toast = useToast();
  const [selected, setSelected] = useState<string | null>(null);
  const [qty, setQty] = useState(0);
  const [loading, setLoading] = useState(false);
  const inv = getInventory(donation);
  const available = inv.donationAvailable;

  const options = useMemo(() => {
    const load = activeLoadByNgo(donations);
    const perUnit = UNIT_META[donation.unit].mealsPerUnit;
    const needsCold = STORAGE_META[donation.storage].needsColdChain;
    const busy = donation.claims.filter((c) => OPEN_CLAIM.includes(c.status)).map((c) => c.ngoId);
    return ngos
      .map((ngo) => {
        const remaining = Math.max(0, ngo.dailyCapacityMeals - ngo.committedMeals - (load[ngo.id] ?? 0));
        const canTake = Math.min(available, Math.floor(remaining / perUnit));
        const accepts = ngo.acceptedCategories.includes(donation.category);
        return {
          ngo,
          remaining,
          canTake,
          accepts,
          busy: busy.includes(ngo.id),
          coldIssue: needsCold && !ngo.coldStorage,
          fits: accepts && canTake >= available,
          km: distanceKm(donation.pickup, ngo),
        };
      })
      .sort((a, b) => Number(b.fits) - Number(a.fits) || Number(b.accepts) - Number(a.accepts) || a.km - b.km);
  }, [ngos, donations, donation, available]);

  const choice = options.find((o) => o.ngo.id === selected);
  const maxQty = choice ? Math.max(0, choice.canTake) : available;

  const pick = (id: string) => {
    const o = options.find((x) => x.ngo.id === id);
    setSelected(id);
    setQty(o ? Math.max(1, o.canTake) : available);
  };

  const close = () => {
    if (loading) return;
    setSelected(null);
    onClose();
  };

  const submit = async () => {
    if (!selected) return;
    setLoading(true);
    const result = await claimDonation(donation.id, selected, qty);
    setLoading(false);
    if (!result.ok) {
      toast({ title: "Couldn't accept donation", description: result.error, variant: "error" });
      return;
    }
    const ngo = ngos.find((n) => n.id === selected);
    toast({
      title: "Donation accepted",
      description: `${ngo?.name} accepted ${formatQuantity(qty, donation.unit)} — free of charge. ${available - qty > 0 ? `${available - qty} left for other NGOs.` : ""}`,
      action: { label: "View batch", href: `/dashboard/donations/${donation.id}` },
    });
    setSelected(null);
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      size="lg"
      title="Accept this donation"
      description={
        <>
          Choose which organization will collect <span className="font-semibold text-ink">{donation.title}</span> (
          {CATEGORY_META[donation.category].label.toLowerCase()}). Only the donation allocation is shown —{" "}
          <span className="font-semibold text-ink">{formatQuantity(available, donation.unit)} available, free for NGOs</span>. In demo mode you can act on
          behalf of any sample NGO.
        </>
      }
      icon={
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-lime text-forest">
          <Hand className="size-5" aria-hidden />
        </span>
      }
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={submit} loading={loading} disabled={!selected || qty < 1 || qty > maxQty}>
            Accept {selected && qty > 0 ? formatQuantity(qty, donation.unit) : ""}
          </Button>
        </>
      }
    >
      {donation.mode === "split" && (
        <p className="mb-3 flex gap-2 rounded-lg bg-ivory px-3 py-2 text-xs text-muted">
          <Info className="mt-0.5 size-3.5 shrink-0 text-emerald" aria-hidden />
          Split batch: {formatQuantity(donation.saleQuantity, donation.unit)} are sold commercially by the business; {formatQuantity(donation.donationQuantity, donation.unit)} are
          allocated to charity.
        </p>
      )}
      {selected && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald/30 bg-lime-soft/40 px-3.5 py-3">
          <div>
            <p className="text-sm font-semibold">Quantity to accept</p>
            <p className="text-xs text-muted">
              Up to {formatQuantity(maxQty, donation.unit)} {maxQty < available ? "(limited by today's capacity)" : ""}
            </p>
          </div>
          <QuantityStepper value={qty} min={1} max={maxQty} onChange={setQty} label="Quantity to accept" />
        </div>
      )}
      <fieldset>
        <legend className="sr-only">Organization</legend>
        <div className="space-y-2 pb-2">
          {options.map(({ ngo, remaining, canTake, accepts, busy, coldIssue, fits, km }) => {
            const active = selected === ngo.id;
            const disabled = !accepts || canTake < 1 || busy;
            return (
              <label
                key={ngo.id}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition",
                  active ? "border-emerald bg-lime-soft/50 ring-4 ring-emerald/10" : "border-line hover:border-line-strong",
                  disabled && "cursor-not-allowed opacity-55 hover:border-line",
                )}
              >
                <input type="radio" name="ngo" value={ngo.id} disabled={disabled} checked={active} onChange={() => pick(ngo.id)} className="sr-only" />
                <span className="grid size-10 shrink-0 place-items-center rounded-lg text-xs font-bold text-white" style={{ backgroundColor: ngo.accent }} aria-hidden>
                  {ngo.initials}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold">{ngo.name}</span>
                    <VerificationBadge status={ngo.verification.status} />
                  </span>
                  <span className="mt-1 block text-xs text-muted">
                    {ngo.area} · {km.toFixed(1)} km · {remaining} meals of capacity left today
                  </span>
                  <span className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                    {busy ? (
                      <span className="inline-flex items-center gap-1 text-muted">Already has an open claim on this batch</span>
                    ) : accepts ? (
                      <span className="inline-flex items-center gap-1 text-emerald-dark">
                        <BadgeCheck className="size-3.5" aria-hidden /> Accepts {CATEGORY_META[donation.category].short.toLowerCase()}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-danger-ink">
                        <TriangleAlert className="size-3.5" aria-hidden /> Doesn&apos;t accept this category
                      </span>
                    )}
                    {coldIssue && (
                      <span className="inline-flex items-center gap-1 text-warning-ink">
                        <Snowflake className="size-3.5" aria-hidden /> No cold storage
                      </span>
                    )}
                    {accepts && !busy && !fits && canTake > 0 && (
                      <span className="inline-flex items-center gap-1 text-warning-ink">
                        <TriangleAlert className="size-3.5" aria-hidden /> Can take {canTake} of {available}
                      </span>
                    )}
                  </span>
                </span>
                <span
                  className={cn(
                    "mt-1 grid size-5 shrink-0 place-items-center rounded-full border transition",
                    active ? "border-emerald bg-emerald text-white" : "border-line-strong",
                  )}
                  aria-hidden
                >
                  {active && <Check className="size-3" strokeWidth={3} />}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
    </Dialog>
  );
}

/** Accessible − [n] + quantity control. */
export function QuantityStepper({
  value,
  min,
  max,
  onChange,
  label,
  size = "md",
}: {
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  label: string;
  size?: "md" | "lg";
}) {
  const clamp = (v: number) => Math.max(min, Math.min(max, Math.round(v) || min));
  const h = size === "lg" ? "h-11" : "h-9";
  return (
    <div className={cn("inline-flex items-center rounded-lg border border-line-strong bg-white text-ink shadow-soft", h)}>
      <button
        type="button"
        onClick={() => onChange(clamp(value - 1))}
        disabled={value <= min}
        className={cn("grid place-items-center rounded-l-lg text-ink transition hover:bg-sand disabled:opacity-35", size === "lg" ? "w-11" : "w-9")}
        aria-label={`Decrease ${label.toLowerCase()}`}
      >
        <Minus className="size-4" aria-hidden />
      </button>
      <input
        type="number"
        inputMode="numeric"
        aria-label={label}
        value={value}
        min={min}
        max={max}
        onChange={(e) => onChange(clamp(Number(e.target.value)))}
        className={cn("h-full w-14 border-x border-line bg-white text-center font-semibold text-ink tabular [appearance:textfield] focus:outline-none focus:ring-2 focus:ring-inset focus:ring-emerald/30 [&::-webkit-inner-spin-button]:appearance-none", size === "lg" && "text-lg")}
      />
      <button
        type="button"
        onClick={() => onChange(clamp(value + 1))}
        disabled={value >= max}
        className={cn("grid place-items-center rounded-r-lg text-ink transition hover:bg-sand disabled:opacity-35", size === "lg" ? "w-11" : "w-9")}
        aria-label={`Increase ${label.toLowerCase()}`}
      >
        <Plus className="size-4" aria-hidden />
      </button>
    </div>
  );
}
