"use client";

import {
  ArrowLeft,
  Ban,
  Building2,
  CalendarClock,
  Check,
  ChefHat,
  FilePen,
  Hand,
  HandHeart,
  Layers,
  Mail,
  MapPin,
  Navigation,
  Package,
  PackageCheck,
  PackageSearch,
  Phone,
  Rocket,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Thermometer,
  Timer,
  Truck,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ClaimBadge, DemoBadge, ListingStatusBadge, ModeBadge, ReservationBadge, UrgencyBadge, VerificationBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/field";
import { FoodArt } from "@/components/ui/food-art";
import { EmptyState, Panel, PanelHeader, Skeleton } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { CATEGORY_META, DONOR_TYPE_LABEL, LISTING_STATUS_META, STORAGE_META, getUrgency } from "@/lib/constants";
import { DEFAULT_CITY } from "@/lib/locations";
import { useDonation, useNow } from "@/lib/hooks";
import { donationOpen, getInventory, isExpired, listingStatus, saleOpen } from "@/lib/inventory";
import { ReserveDialog } from "@/components/marketplace/reserve-dialog";
import { cancelDonation, publishDraft, updateClaimStatus, updateReservation } from "@/lib/services/donations";
import type { ClaimStatus, Donation, DonationClaim, ListingStatus, NGO, Reservation } from "@/lib/types";
import { distanceKm, donationMeals, expiryLabel, formatDateTime, formatMoney, formatQuantity, formatRelative } from "@/lib/utils";
import { ClaimDialog } from "./claim-dialog";
import { AllocationBar, InventoryStats, PriceTag } from "./inventory-parts";
import { ActivityTimeline, ClaimSteps } from "./status-timeline";

type Pending =
  | { kind: "claim"; claim: DonationClaim; to: ClaimStatus }
  | { kind: "reservation"; reservation: Reservation; to: "completed" | "cancelled" }
  | { kind: "cancel" }
  | { kind: "publish" }
  | null;

const CANCEL_REASONS = ["Food is no longer available", "Listed by mistake", "Sold through in store", "Food safety concern", "Other"];

export function DonationDetail({ id }: { id: string }) {
  const { ready, donation, state } = useDonation(id);
  const now = useNow();
  const toast = useToast();
  const [claimOpen, setClaimOpen] = useState(false);
  const [reserveOpen, setReserveOpen] = useState(false);
  const [pending, setPending] = useState<Pending>(null);
  const [loading, setLoading] = useState(false);
  const [reason, setReason] = useState(CANCEL_REASONS[0]);
  const [received, setReceived] = useState("");
  const use24h = state.preferences.display.use24HourTime;

  if (!ready) return <DetailSkeleton />;

  if (!donation) {
    return (
      <Panel className="mx-auto max-w-xl">
        <EmptyState
          icon={<PackageSearch aria-hidden />}
          title="Listing not found"
          description={`We couldn't find a listing with the reference “${id}”. It may have been removed when the demo data was reset.`}
          action={
            <ButtonLink href="/dashboard/my-donations" variant="secondary">
              <ArrowLeft aria-hidden /> Back to listings
            </ButtonLink>
          }
        />
      </Panel>
    );
  }

  const ngoById = (ngoId: string) => state.ngos.find((n) => n.id === ngoId);
  const status = listingStatus(donation, now);
  const inv = getInventory(donation);
  const urgency = getUrgency(donation.expiresAt, now);
  const expired = isExpired(donation, now);
  const live = status !== "completed" && status !== "cancelled" && status !== "draft" && !expired;
  const storage = STORAGE_META[donation.storage];
  const canClaim = donationOpen(donation, now) && inv.donationAvailable > 0;
  const canReserve = saleOpen(donation, now) && inv.saleAvailable > 0;
  const canCancel = !donation.cancelledAt && status !== "completed" && !donation.claims.some((c) => c.status === "picked_up");

  const run = async () => {
    if (!pending) return;
    setLoading(true);
    let result;
    if (pending.kind === "cancel") result = await cancelDonation(donation.id, reason);
    else if (pending.kind === "publish") result = await publishDraft(donation.id);
    else if (pending.kind === "reservation") result = await updateReservation(donation.id, pending.reservation.id, pending.to);
    else result = await updateClaimStatus(donation.id, pending.claim.id, pending.to, pending.to === "received" ? { receivedQuantity: Number(received) } : {});
    setLoading(false);
    const done = pending;
    setPending(null);
    if (!result.ok) {
      toast({ title: "Action not allowed", description: result.error, variant: "error" });
      return;
    }
    if (done.kind === "cancel") toast({ title: "Listing cancelled", description: "Open reservations and NGO claims were released.", variant: "info" });
    if (done.kind === "publish") toast({ title: "Listing published", description: "Customers and NGOs can now see this batch.", variant: "success" });
    if (done.kind === "reservation")
      toast(
        done.to === "completed"
          ? { title: "Sale completed", description: `${formatMoney(done.reservation.quantity * done.reservation.unitPrice)} added to completed revenue.`, variant: "success" }
          : { title: "Reservation cancelled", description: `${formatQuantity(done.reservation.quantity, donation.unit)} returned to sale inventory.`, variant: "info" },
      );
    if (done.kind === "claim") {
      const name = ngoById(done.claim.ngoId)?.name ?? "The organization";
      const messages: Partial<Record<ClaimStatus, Parameters<typeof toast>[0]>> = {
        accepted: { title: "Offer accepted", description: `${name} will collect ${formatQuantity(done.claim.quantity, donation.unit)}. Not complete until received.`, variant: "success" },
        declined: {
          title: "Offer declined",
          description: `${formatQuantity(done.claim.quantity, donation.unit)} returned to the donation pool.`,
          variant: "info",
          action: { label: "Recommend another NGO", href: `/dashboard/matching?donation=${donation.id}` },
        },
        picked_up: { title: "Pickup confirmed", description: `${name} has collected the food.`, variant: "success" },
        received: { title: "Receipt confirmed", description: `${name} confirmed the quantity. Added to impact reports.`, variant: "success" },
        released: { title: "Claim released", description: `${formatQuantity(done.claim.quantity, donation.unit)} returned to the donation pool.`, variant: "info" },
      };
      const m = messages[done.to];
      if (m) toast(m);
    }
  };

  const openClaimAction = (claim: DonationClaim, to: ClaimStatus) => {
    if (to === "received") setReceived(String(claim.quantity));
    setPending({ kind: "claim", claim, to });
  };

  const copy = pending ? confirmCopy(pending, donation, ngoById, received) : null;
  const receivedInvalid =
    pending?.kind === "claim" && pending.to === "received" && (!/^\d+$/.test(received) || Number(received) > pending.claim.quantity);

  return (
    <>
      <Link href={donation.ownedByCurrentUser ? "/dashboard/my-donations" : "/dashboard/donations"} className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden /> {donation.ownedByCurrentUser ? "Back to listings" : "Back to NGO donations"}
      </Link>

      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <ListingStatusBadge status={status} />
            <ModeBadge mode={donation.mode} />
            {live && (urgency === "critical" || urgency === "high") && <UrgencyBadge urgency={urgency} />}
            <span className="text-xs font-medium text-subtle">{donation.id}</span>
            {donation.ownedByCurrentUser && <DemoBadge label="Your listing" />}
          </div>
          <h1 className="text-2xl font-bold sm:text-3xl">{donation.title}</h1>
          <p className="mt-1 text-muted">
            {donation.donor.name} · {DONOR_TYPE_LABEL[donation.donor.type]} · {donation.draft ? "Draft saved" : "Listed"} {formatDateTime(donation.createdAt, use24h)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canCancel && (
            <Button variant="ghost" onClick={() => setPending({ kind: "cancel" })}>
              <Ban aria-hidden /> Cancel listing
            </Button>
          )}
          {donation.draft && !donation.cancelledAt && (
            <>
              <ButtonLink href={`/dashboard/donations/${donation.id}/edit`} variant="secondary">
                <FilePen aria-hidden /> Edit draft
              </ButtonLink>
              <Button onClick={() => setPending({ kind: "publish" })} disabled={expired}>
                <Rocket aria-hidden /> Publish listing
              </Button>
            </>
          )}
          {canReserve && (
            <Button variant="secondary" onClick={() => setReserveOpen(true)}>
              <ShoppingBag aria-hidden /> Reserve as customer
            </Button>
          )}
          {canClaim && (
            <>
              <ButtonLink href={`/dashboard/matching?donation=${donation.id}`} variant="secondary">
                <Sparkles aria-hidden /> Find NGO
              </ButtonLink>
              <Button onClick={() => setClaimOpen(true)}>
                <Hand aria-hidden /> Accept as NGO
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-6">
          {/* Shared inventory */}
          <Panel>
            <PanelHeader
              title="Shared inventory"
              description={
                donation.mode === "split"
                  ? `One batch of ${formatQuantity(inv.total, donation.unit)} split into ${inv.saleAllocated} for discounted sale and ${inv.donationAllocated} for NGOs — no duplicate stock.`
                  : donation.mode === "sell"
                    ? `The whole batch of ${formatQuantity(inv.total, donation.unit)} is allocated to discounted sale.`
                    : `The whole batch of ${formatQuantity(inv.total, donation.unit)} is allocated to NGO donation.`
              }
              action={<Layers className="size-5 text-subtle" aria-hidden />}
            />
            <div className="space-y-5 p-5 sm:p-6">
              <AllocationBar donation={donation} showLegend height="h-3" />
              <InventoryStats donation={donation} />
            </div>
          </Panel>

          {/* Channels */}
          <div className="grid gap-6 2xl:grid-cols-2">
            {donation.saleQuantity > 0 && (
              <SaleChannel donation={donation} now={now} canReserve={canReserve} onReserve={() => setReserveOpen(true)} onAction={(reservation, to) => setPending({ kind: "reservation", reservation, to })} />
            )}
            {donation.donationQuantity > 0 && (
              <DonationChannel donation={donation} ngoById={ngoById} canClaim={canClaim} onClaim={() => setClaimOpen(true)} onAction={openClaimAction} use24h={use24h} />
            )}
          </div>

          <Panel className="overflow-hidden">
            <FoodArt category={donation.category} image={donation.image} alt={donation.title} className="h-48 w-full sm:h-60" />
            <div className="p-5 sm:p-6">
              <h2 className="text-[15px] font-bold">About this food</h2>
              <p className="mt-2 leading-relaxed text-ink/80">{donation.description}</p>
              <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-3">
                <Fact icon={<ChefHat aria-hidden />} label="Category" value={CATEGORY_META[donation.category].label} />
                <Fact icon={<Package aria-hidden />} label="Batch size" value={formatQuantity(donation.quantity, donation.unit)} sub={`≈ ${donationMeals(donation)} meal-equivalents`} />
                <Fact icon={<Thermometer aria-hidden />} label="Storage" value={storage.label} sub={storage.description} />
                <Fact icon={<CalendarClock aria-hidden />} label="Prepared" value={donation.preparedAt ? formatDateTime(donation.preparedAt, use24h) : "Not specified"} />
                <Fact
                  icon={<CalendarClock aria-hidden />}
                  label="Safe collection deadline"
                  value={formatDateTime(donation.expiresAt, use24h)}
                  sub={live || expired ? expiryLabel(donation.expiresAt, now) : undefined}
                  danger={live && urgency === "critical"}
                />
                {donation.pricing ? (
                  <Fact icon={<Timer aria-hidden />} label="Customer pickup by" value={formatDateTime(donation.pricing.pickupDeadline, use24h)} sub={formatRelative(donation.pricing.pickupDeadline, now)} />
                ) : (
                  <Fact
                    icon={<ShieldCheck aria-hidden />}
                    label="Safety declaration"
                    value={donation.safetyDeclaredAt ? "Confirmed" : "Not signed"}
                    sub={donation.safetyDeclaredAt ? formatDateTime(donation.safetyDeclaredAt, use24h) : undefined}
                  />
                )}
              </dl>
            </div>
          </Panel>

          <div className="grid gap-6 lg:grid-cols-2">
            <Panel>
              <PanelHeader title="Pickup details" />
              <div className="p-5 sm:p-6">
                <MiniMap />
                <p className="mt-4 flex items-start gap-2 font-semibold">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-emerald" aria-hidden />
                  <span>
                    {donation.pickup.address}
                    <span className="block text-sm font-normal text-muted">{donation.pickup.area}, {DEFAULT_CITY}</span>
                  </span>
                </p>
                {donation.pickup.instructions && <p className="mt-3 rounded-lg bg-ivory px-3 py-2 text-[13px] text-ink/80">{donation.pickup.instructions}</p>}
              </div>
            </Panel>
            <Panel>
              <PanelHeader title="Business" />
              <div className="p-5 sm:p-6">
                <div className="flex items-center gap-3">
                  <span className="grid size-11 place-items-center rounded-xl bg-sand text-forest">
                    <Building2 className="size-5" aria-hidden />
                  </span>
                  <div>
                    <p className="font-semibold">{donation.donor.name}</p>
                    <p className="text-[13px] text-muted">{DONOR_TYPE_LABEL[donation.donor.type]}</p>
                  </div>
                </div>
                <dl className="mt-5 space-y-2.5 text-sm">
                  <div className="flex items-center gap-2.5">
                    <dt className="sr-only">Contact</dt>
                    <Hand className="size-4 text-subtle" aria-hidden />
                    <dd>{donation.donor.contactName}</dd>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <dt className="sr-only">Phone</dt>
                    <Phone className="size-4 text-subtle" aria-hidden />
                    <dd>
                      <a href={`tel:${donation.donor.contactPhone.replace(/[^\d+]/g, "")}`} className="hover:text-emerald">
                        {donation.donor.contactPhone}
                      </a>
                    </dd>
                  </div>
                  {donation.donor.contactEmail && (
                    <div className="flex items-center gap-2.5">
                      <dt className="sr-only">Email</dt>
                      <Mail className="size-4 text-subtle" aria-hidden />
                      <dd className="truncate">{donation.donor.contactEmail}</dd>
                    </div>
                  )}
                </dl>
                <p className="mt-4 text-xs text-subtle">Fictional demo contact details.</p>
              </div>
            </Panel>
          </div>
        </div>

        <div className="space-y-6">
          <NextStep status={status} donation={donation} />
          <Panel>
            <PanelHeader title="Tracking" description="Every reservation, offer and handover on this batch" />
            <div className="p-5 sm:p-6">
              <ActivityTimeline events={donation.history} use24h={use24h} />
            </div>
          </Panel>
        </div>
      </div>

      {claimOpen && <ClaimDialog donation={donation} open={claimOpen} onClose={() => setClaimOpen(false)} />}
      {reserveOpen && donation.pricing && <ReserveDialog donation={donation} open={reserveOpen} onClose={() => setReserveOpen(false)} />}
      {copy && pending && (
        <ConfirmDialog
          open
          onClose={() => setPending(null)}
          onConfirm={run}
          loading={loading}
          title={copy.title}
          description={copy.description}
          confirmLabel={copy.label}
          tone={copy.tone}
          confirmDisabled={receivedInvalid}
          icon={
            <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${copy.tone === "danger" ? "bg-danger-soft text-danger-ink" : "bg-lime text-forest"}`}>{copy.icon}</span>
          }
        >
          {pending.kind === "cancel" ? (
            <label className="block pb-2 text-sm font-medium">
              Reason
              <div className="mt-1.5">
                <Select value={reason} onChange={(e) => setReason(e.target.value)}>
                  {CANCEL_REASONS.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </Select>
              </div>
            </label>
          ) : pending.kind === "claim" && pending.to === "received" ? (
            <label className="block pb-2 text-sm font-medium">
              Quantity received ({formatQuantity(pending.claim.quantity, donation.unit).replace(/^[\d,]+\s/, "")})
              <div className="mt-1.5">
                <Input inputMode="numeric" value={received} onChange={(e) => setReceived(e.target.value)} aria-invalid={receivedInvalid || undefined} />
              </div>
              <span className={`mt-1 block text-xs ${receivedInvalid ? "text-danger-ink" : "text-muted"}`}>
                {receivedInvalid ? `Enter a whole number from 0 to ${pending.claim.quantity}.` : `Claimed: ${pending.claim.quantity}. Record any shortfall honestly.`}
              </span>
            </label>
          ) : undefined}
        </ConfirmDialog>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */

function SaleChannel({
  donation,
  now,
  canReserve,
  onReserve,
  onAction,
}: {
  donation: Donation;
  now: number;
  canReserve: boolean;
  onReserve: () => void;
  onAction: (r: Reservation, to: "completed" | "cancelled") => void;
}) {
  const inv = getInventory(donation);
  const list = [...donation.reservations].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const gross = donation.reservations.filter((r) => r.status === "completed").reduce((s, r) => s + r.quantity * r.unitPrice, 0);
  return (
    <Panel>
      <PanelHeader
        title="Sale channel"
        description={`${inv.saleAvailable} of ${inv.saleAllocated} open · ${inv.saleReserved} reserved · ${inv.saleCollected} collected`}
        action={<Store className="size-5 text-tangerine-dark" aria-hidden />}
      />
      <div className="p-5 sm:p-6">
        {donation.pricing && (
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3 rounded-xl bg-ivory p-4">
            <div>
              <p className="text-xs text-muted">Price per {formatQuantity(1, donation.unit).replace(/^1\s/, "")}</p>
              <PriceTag pricing={donation.pricing} />
            </div>
            <div className="text-right">
              <p className="text-xs text-muted">Completed sales</p>
              <p className="font-display text-lg font-extrabold tabular">{formatMoney(gross)}</p>
            </div>
          </div>
        )}
        <AllocationBar donation={donation} channel="sale" className="mb-4" />
        {list.length ? (
          <ul className="divide-y divide-line rounded-xl border border-line">
            {list.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 px-3.5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                    {r.customerName}
                    <ReservationBadge status={r.status} />
                  </p>
                  <p className="mt-0.5 text-xs text-muted tabular">
                    {r.code} · {formatQuantity(r.quantity, donation.unit)} · {formatMoney(r.quantity * r.unitPrice)} · {formatRelative(r.createdAt, now)}
                  </p>
                </div>
                {r.status === "reserved" && (
                  <div className="flex gap-1.5">
                    <Button size="sm" variant="ghost" onClick={() => onAction(r, "cancelled")} aria-label={`Cancel reservation ${r.code}`}>
                      <XCircle aria-hidden />
                    </Button>
                    <Button size="sm" onClick={() => onAction(r, "completed")}>
                      <Check aria-hidden /> Mark collected
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">No customer reservations yet.</p>
        )}
        {canReserve && (
          <Button variant="secondary" size="sm" className="mt-3 w-full" onClick={onReserve}>
            <ShoppingBag aria-hidden /> Simulate a customer reservation
          </Button>
        )}
        <p className="mt-3 text-xs text-subtle">Reservations are not revenue until collected. No payment is processed in the demo.</p>
      </div>
    </Panel>
  );
}

function DonationChannel({
  donation,
  ngoById,
  canClaim,
  onClaim,
  onAction,
  use24h,
}: {
  donation: Donation;
  ngoById: (id: string) => NGO | undefined;
  canClaim: boolean;
  onClaim: () => void;
  onAction: (c: DonationClaim, to: ClaimStatus) => void;
  use24h: boolean;
}) {
  const inv = getInventory(donation);
  const list = [...donation.claims].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <Panel>
      <PanelHeader
        title="Donation channel"
        description={`${inv.donationAvailable} of ${inv.donationAllocated} open · ${inv.donationCommitted} committed to NGOs · free of charge`}
        action={<HandHeart className="size-5 text-emerald" aria-hidden />}
      />
      <div className="p-5 sm:p-6">
        <AllocationBar donation={donation} channel="donation" className="mb-4" />
        {list.length ? (
          <ul className="space-y-3">
            {list.map((c) => {
              const ngo = ngoById(c.ngoId);
              const km = ngo ? distanceKm(donation.pickup, ngo) : null;
              return (
                <li key={c.id} className="rounded-xl border border-line p-3.5">
                  <div className="flex items-start gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg text-[11px] font-bold text-white" style={{ backgroundColor: ngo?.accent ?? "#123D32" }} aria-hidden>
                      {ngo?.initials ?? "?"}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                        <Link href={`/dashboard/ngos?focus=${c.ngoId}`} className="hover:text-emerald">
                          {ngo?.name ?? "Unknown organization"}
                        </Link>
                        <ClaimBadge status={c.status} />
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted tabular">
                        {formatQuantity(c.quantity, donation.unit)}
                        {c.status === "received" && c.receivedQuantity !== undefined && c.receivedQuantity < c.quantity && (
                          <span className="font-semibold text-warning-ink">· {c.receivedQuantity} received</span>
                        )}
                        {km !== null && (
                          <span className="inline-flex items-center gap-1">
                            · <Navigation className="size-3" aria-hidden /> {km.toFixed(1)} km
                          </span>
                        )}
                        {c.matchScore !== undefined && <span>· match score {c.matchScore}</span>}
                        <span>· {formatDateTime(c.updatedAt, use24h)}</span>
                      </p>
                      {ngo && (
                        <div className="mt-1.5">
                          <VerificationBadge status={ngo.verification.status} />
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="mt-3">
                    <ClaimSteps claim={c} />
                  </div>
                  <ClaimActions claim={c} onAction={onAction} donationId={donation.id} />
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">No NGO has claimed this allocation yet.</p>
        )}
        {canClaim && (
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <ButtonLink href={`/dashboard/matching?donation=${donation.id}`} variant="lime" size="sm">
              <Sparkles aria-hidden /> Recommend an NGO
            </ButtonLink>
            <Button variant="secondary" size="sm" onClick={onClaim}>
              Choose NGO manually
            </Button>
          </div>
        )}
        <p className="mt-3 text-xs text-subtle">NGOs see only this donation allocation, never the sale stock. Accepting is not completion — the NGO confirms receipt.</p>
      </div>
    </Panel>
  );
}

function ClaimActions({ claim, onAction, donationId }: { claim: DonationClaim; onAction: (c: DonationClaim, to: ClaimStatus) => void; donationId: string }) {
  if (claim.status === "offered")
    return (
      <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
        <span className="mr-auto self-center text-xs text-muted">Respond as the NGO (demo):</span>
        <Button size="sm" variant="secondary" onClick={() => onAction(claim, "declined")}>
          <XCircle aria-hidden /> Decline
        </Button>
        <Button size="sm" onClick={() => onAction(claim, "accepted")}>
          <Check aria-hidden /> Accept
        </Button>
      </div>
    );
  if (claim.status === "accepted")
    return (
      <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
        <Button size="sm" variant="ghost" onClick={() => onAction(claim, "released")}>
          <RotateCcw aria-hidden /> Release
        </Button>
        <Button size="sm" className="ml-auto" onClick={() => onAction(claim, "picked_up")}>
          <Truck aria-hidden /> Confirm pickup
        </Button>
      </div>
    );
  if (claim.status === "picked_up")
    return (
      <div className="mt-3 flex justify-end border-t border-line pt-3">
        <Button size="sm" onClick={() => onAction(claim, "received")}>
          <PackageCheck aria-hidden /> Confirm receipt &amp; quantity
        </Button>
      </div>
    );
  if (claim.status === "declined")
    return (
      <div className="mt-3 flex justify-end border-t border-line pt-3">
        <ButtonLink href={`/dashboard/matching?donation=${donationId}`} size="sm" variant="secondary">
          <Sparkles aria-hidden /> Recommend another NGO
        </ButtonLink>
      </div>
    );
  return null;
}

function confirmCopy(pending: NonNullable<Pending>, donation: Donation, ngoById: (id: string) => NGO | undefined, received: string) {
  void received;
  if (pending.kind === "cancel")
    return {
      title: "Cancel this listing?",
      description: "Customers and NGOs will no longer see it. Open reservations and NGO claims are released. Completed handovers stay on record.",
      label: "Cancel listing",
      tone: "danger" as const,
      icon: <Ban className="size-5" aria-hidden />,
    };
  if (pending.kind === "publish")
    return {
      title: "Publish this listing?",
      description: `${donation.title} becomes visible${donation.saleQuantity ? " in the marketplace" : ""}${donation.saleQuantity && donation.donationQuantity ? " and" : ""}${donation.donationQuantity ? " to NGOs" : ""}.`,
      label: "Publish",
      icon: <Rocket className="size-5" aria-hidden />,
    };
  if (pending.kind === "reservation")
    return pending.to === "completed"
      ? {
          title: "Mark as collected?",
          description: `${pending.reservation.customerName} collected ${formatQuantity(pending.reservation.quantity, donation.unit)} and paid ${formatMoney(pending.reservation.quantity * pending.reservation.unitPrice)} at the counter. This counts as completed revenue.`,
          label: "Mark collected",
          icon: <Check className="size-5" aria-hidden />,
        }
      : {
          title: "Cancel this reservation?",
          description: `${formatQuantity(pending.reservation.quantity, donation.unit)} return to sale inventory. Nothing was charged, so no refund is needed.`,
          label: "Cancel reservation",
          tone: "danger" as const,
          icon: <XCircle className="size-5" aria-hidden />,
        };
  const name = ngoById(pending.claim.ngoId)?.name ?? "the organization";
  const q = formatQuantity(pending.claim.quantity, donation.unit);
  switch (pending.to) {
    case "accepted":
      return { title: "Accept this offer?", description: `${name} commits to collecting ${q} free of charge before the safe collection deadline.`, label: "Accept offer", icon: <Check className="size-5" aria-hidden /> };
    case "declined":
      return { title: "Decline this offer?", description: `${q} return to the donation pool so the coordinator can recommend another NGO.`, label: "Decline", tone: "danger" as const, icon: <XCircle className="size-5" aria-hidden /> };
    case "picked_up":
      return { title: "Confirm pickup", description: `Confirm that ${name} collected ${q} from ${donation.donor.name}.`, label: "Confirm pickup", icon: <Truck className="size-5" aria-hidden /> };
    case "received":
      return { title: "Confirm receipt", description: `${name} confirms the food arrived. Enter the quantity actually received.`, label: "Confirm receipt", icon: <PackageCheck className="size-5" aria-hidden /> };
    case "released":
      return { title: "Release this claim?", description: `${name} will no longer collect ${q}; it returns to the donation pool.`, label: "Release claim", icon: <RotateCcw className="size-5" aria-hidden /> };
    default:
      return null;
  }
}

function Fact({ icon, label, value, sub, danger }: { icon: React.ReactNode; label: string; value: string; sub?: string; danger?: boolean }) {
  return (
    <div className="bg-white p-4">
      <dt className="flex items-center gap-1.5 text-xs font-medium text-muted [&_svg]:size-3.5">
        {icon}
        {label}
      </dt>
      <dd className="mt-1.5 text-sm font-semibold text-ink">{value}</dd>
      {sub && <dd className={`mt-0.5 text-xs ${danger ? "font-semibold text-danger-ink" : "text-muted"}`}>{sub}</dd>}
    </div>
  );
}

function NextStep({ status, donation }: { status: ListingStatus; donation: Donation }) {
  const inv = getInventory(donation);
  const parts: string[] = [];
  if (status === "draft") parts.push("Publish the draft so customers and NGOs can see it.");
  if (inv.saleReserved) parts.push(`Hand over ${inv.saleReserved} reserved portions and mark them collected.`);
  if (inv.donationOffered) parts.push(`${inv.donationOffered} offered to an NGO — waiting for them to accept or decline.`);
  if (inv.donationAccepted) parts.push(`${inv.donationAccepted} accepted by NGOs — confirm pickup when they collect.`);
  if (inv.donationPickedUp) parts.push(`${inv.donationPickedUp} in transit — the NGO confirms receipt and quantity.`);
  if (status !== "draft" && status !== "cancelled" && status !== "expired" && inv.donationAvailable) parts.push(`${inv.donationAvailable} still open for donation — ask the coordinator to recommend an NGO.`);
  if (!parts.length) parts.push(LISTING_STATUS_META[status].description);
  return (
    <div className="rounded-2xl border border-line bg-ivory p-5">
      <p className="text-xs font-semibold uppercase tracking-wider text-emerald">Next step</p>
      <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-ink/80">
        {parts.map((p) => (
          <li key={p} className="flex gap-2">
            <span className="mt-2 size-1.5 shrink-0 rounded-full bg-emerald" aria-hidden />
            {p}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-subtle">Donation steps: Available → Accepted → Pickup Confirmed → Received.</p>
    </div>
  );
}

function MiniMap() {
  return (
    <div className="relative h-36 overflow-hidden rounded-xl border border-line bg-[#EEF2EA]" role="img" aria-label="Stylized map preview">
      <svg className="absolute inset-0 size-full" viewBox="0 0 320 140" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <path d="M0 40 H320 M0 95 H320 M70 0 V140 M180 0 V140 M260 0 V140" stroke="#fff" strokeWidth="8" />
        <path d="M0 20 L320 120" stroke="#fff" strokeWidth="5" />
        <rect x="190" y="10" width="60" height="22" rx="4" fill="#DDE7D5" />
        <rect x="85" y="105" width="80" height="26" rx="4" fill="#DDE7D5" />
      </svg>
      <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-full">
        <span className="grid size-9 place-items-center rounded-full rounded-bl-none bg-forest text-lime shadow-pop [transform:rotate(-45deg)]">
          <MapPin className="size-4 [transform:rotate(45deg)]" aria-hidden />
        </span>
      </span>
      <span className="absolute bottom-2 right-2 rounded bg-white/90 px-1.5 py-0.5 text-[10px] font-medium text-muted">Map preview · demo</span>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div>
      <Skeleton className="mb-3 h-4 w-32" />
      <Skeleton className="mb-8 h-9 w-80" />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Skeleton className="h-[520px] rounded-2xl" />
        <Skeleton className="h-[420px] rounded-2xl" />
      </div>
    </div>
  );
}
