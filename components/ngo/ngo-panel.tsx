"use client";

import { ArrowRight, Check, HandHeart, Inbox, PackageCheck, RotateCcw, SearchX, ShieldAlert, Truck, Users, XCircle } from "lucide-react";
import { ClaimAccountability, DistributionDialog, PickupCodeDialog, SafetyReportDialog } from "@/components/accountability/accountability-parts";
import Link from "next/link";
import { useMemo, useState } from "react";
import { MetricCard, MetricSkeletons, PageHeader } from "@/components/dashboard/page-header";
import { QuantityStepper } from "@/components/donations/claim-dialog";
import { DonationCard } from "@/components/donations/donation-card";
import { ExpiryText } from "@/components/donations/donation-parts";
import { useViewer } from "@/components/layout/viewer-context";
import { ClaimBadge, ModeBadge, VerificationBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/field";
import { FoodArt } from "@/components/ui/food-art";
import { EmptyState, Panel, PanelHeader } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { OPEN_CLAIM } from "@/lib/constants";
import { useDemoState, useNow } from "@/lib/hooks";
import { donationOpen, getInventory } from "@/lib/inventory";
import { claimDonation, updateClaimStatus } from "@/lib/services/donations";
import type { ClaimStatus, Donation, DonationClaim } from "@/lib/types";
import { formatDateTime, formatNumber, formatQuantity, toMeals } from "@/lib/utils";

type Item = { donation: Donation; claim: DonationClaim };

/** Everything the signed-in NGO needs, derived from shared state. */
function useNgoData() {
  const { ready, donations, ngos } = useDemoState();
  const viewer = useViewer();
  const ngoId = viewer?.ngoId;
  const ngo = ngos.find((n) => n.id === ngoId);
  const items = useMemo<Item[]>(
    () =>
      donations
        .flatMap((d) => d.claims.filter((c) => c.ngoId === ngoId).map((c) => ({ donation: d, claim: c })))
        .sort((a, b) => b.claim.updatedAt.localeCompare(a.claim.updatedAt)),
    [donations, ngoId],
  );
  return { ready, donations, ngo, ngoId, items };
}

/* ------------------------------------------------------------------ */
/* Claim row with the NGO's own actions                               */
/* ------------------------------------------------------------------ */

function ClaimRow({ item }: { item: Item }) {
  const { donation: d, claim: c } = item;
  const toast = useToast();
  const now = useNow();
  const [busy, setBusy] = useState<ClaimStatus | null>(null);
  const [received, setReceived] = useState(String(c.quantity));
  const [dialog, setDialog] = useState<"pickup" | "distribution" | "safety" | null>(null);

  const act = async (to: ClaimStatus) => {
    setBusy(to);
    const qty = Number(received);
    const res = await updateClaimStatus(d.id, c.id, to, to === "received" ? { receivedQuantity: qty } : {});
    setBusy(null);
    if (!res.ok) {
      toast({ title: "Couldn't update", description: res.error, variant: "error" });
      return;
    }
    const msg: Partial<Record<ClaimStatus, string>> = {
      accepted: `You accepted ${formatQuantity(c.quantity, d.unit)} — free of charge. Collect before the deadline.`,
      declined: "Offer declined. The business can offer it to another NGO.",
      picked_up: "Pickup confirmed. Confirm receipt once it's back at your organization.",
      received: `Receipt confirmed: ${formatQuantity(qty, d.unit)} received.`,
      released: "Claim released. The food is back in the donation pool.",
    };
    toast({ title: "Updated", description: msg[to], variant: to === "declined" || to === "released" ? "info" : "success" });
  };

  const invalidReceived = !/^\d+$/.test(received) || Number(received) > c.quantity;

  return (
    <li className="flex flex-col gap-4 p-4 sm:p-5 xl:flex-row xl:items-center">
      <FoodArt category={d.category} image={d.image} alt="" className="size-16 shrink-0 rounded-2xl" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-bold">{d.title}</p>
          <ClaimBadge status={c.status} />
          {d.mode === "split" && <ModeBadge mode="split" />}
        </div>
        <p className="mt-0.5 text-sm text-muted">
          {d.donor.name} · {d.pickup.address}, {d.pickup.area}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          <span className="font-semibold text-ink">{formatQuantity(c.quantity, d.unit)}</span>
          <span>≈ {toMeals(c.quantity, d.unit)} meals</span>
          <ExpiryText donation={d} now={now} className="text-xs" />
          {c.status === "received" && c.receivedQuantity !== undefined && <span>Received {formatQuantity(c.receivedQuantity, d.unit)}</span>}
        </p>
        <ClaimAccountability donation={d} claim={c} now={now} />
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {c.status === "offered" && (
          <>
            <Button size="sm" variant="secondary" onClick={() => act("declined")} loading={busy === "declined"} disabled={Boolean(busy)}>
              <XCircle aria-hidden /> Decline
            </Button>
            <Button size="sm" onClick={() => act("accepted")} loading={busy === "accepted"} disabled={Boolean(busy)}>
              <Check aria-hidden /> Accept
            </Button>
          </>
        )}
        {c.status === "accepted" && (
          <>
            <Button size="sm" variant="ghost" onClick={() => act("released")} loading={busy === "released"} disabled={Boolean(busy)}>
              <RotateCcw aria-hidden /> Release
            </Button>
            <Button size="sm" onClick={() => setDialog("pickup")} disabled={Boolean(busy)}>
              <Truck aria-hidden /> Confirm pickup
            </Button>
          </>
        )}
        {c.status === "picked_up" && (
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-2 text-xs text-muted">
              Received
              <Input
                aria-label="Quantity received"
                inputMode="numeric"
                value={received}
                onChange={(e) => setReceived(e.target.value)}
                className="h-9 w-20 text-center"
                aria-invalid={invalidReceived || undefined}
              />
              of {c.quantity}
            </label>
            <Button size="sm" onClick={() => act("received")} loading={busy === "received"} disabled={Boolean(busy) || invalidReceived}>
              <PackageCheck aria-hidden /> Confirm receipt
            </Button>
          </div>
        )}
        {c.status === "received" && !c.distributedAt && (
          <Button size="sm" onClick={() => setDialog("distribution")}>
            <Users aria-hidden /> Confirm distribution
          </Button>
        )}
        {(c.status === "picked_up" || c.status === "received") && (
          <Button size="sm" variant="ghost" onClick={() => setDialog("safety")} aria-label={`Report a food-safety problem with ${d.title}`}>
            <ShieldAlert aria-hidden /> Report issue
          </Button>
        )}
      </div>
      {dialog === "pickup" && <PickupCodeDialog donation={d} claim={c} onClose={() => setDialog(null)} />}
      {dialog === "distribution" && <DistributionDialog donation={d} claim={c} onClose={() => setDialog(null)} />}
      {dialog === "safety" && <SafetyReportDialog donation={d} claim={c} reporterRole="NGO" onClose={() => setDialog(null)} />}
    </li>
  );
}

function ClaimList({ items, empty }: { items: Item[]; empty: { title: string; body: string } }) {
  if (!items.length) return <EmptyState icon={<Inbox aria-hidden />} title={empty.title} description={empty.body} />;
  return (
    <ul className="divide-y divide-line">
      {items.map((it) => (
        <ClaimRow key={it.claim.id} item={it} />
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* Pages                                                              */
/* ------------------------------------------------------------------ */

export function NgoOverview() {
  const { ready, ngo, items, donations, ngoId } = useNgoData();
  const now = useNow();
  const offered = items.filter((i) => i.claim.status === "offered");
  const toCollect = items.filter((i) => i.claim.status === "accepted");
  const transit = items.filter((i) => i.claim.status === "picked_up");
  const received = items.filter((i) => i.claim.status === "received");
  const toDistribute = received.filter((i) => !i.claim.distributedAt);
  const mealsReceived = received.reduce((s, i) => s + toMeals(i.claim.receivedQuantity ?? i.claim.quantity, i.donation.unit), 0);
  const open = donations.filter(
    (d) => donationOpen(d, now) && getInventory(d).donationAvailable > 0 && (!ngo || ngo.acceptedCategories.includes(d.category)) && !d.claims.some((c) => c.ngoId === ngoId && OPEN_CLAIM.includes(c.status)),
  ).length;
  const action = [...offered, ...toCollect, ...transit, ...toDistribute];

  return (
    <>
      <PageHeader
        eyebrow={ngo ? <VerificationBadge status={ngo.verification.status} /> : undefined}
        title={ngo ? ngo.name : "NGO Dashboard"}
        description="Accept offers, collect food on time with the business's pickup code, confirm what you received and how many people you fed. Everything here is free for your organization."
        actions={
          <ButtonLink href="/ngo/donations">
            <HandHeart aria-hidden /> Browse donations
          </ButtonLink>
        }
      />
      {!ready ? (
        <MetricSkeletons />
      ) : (
        <div className="stagger grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <MetricCard accent label="Offers waiting" value={offered.length} icon={<Inbox aria-hidden />} hint="Accept or decline each offer" />
          <MetricCard tone="orange" label="To collect" value={toCollect.length} icon={<Truck aria-hidden />} hint="Accepted, not picked up yet" />
          <MetricCard tone="green" label="Meals received" value={formatNumber(mealsReceived)} icon={<PackageCheck aria-hidden />} hint={`${received.length} completed rescue${received.length === 1 ? "" : "s"}`} />
          <MetricCard tone="sky" label="Open donations" value={open} icon={<HandHeart aria-hidden />} hint="Matching the food you accept" />
        </div>
      )}
      <Panel className="mt-6">
        <PanelHeader
          title="Needs your action"
          description="Offers to answer, food to collect, deliveries and distribution to confirm"
          action={
            <Link href="/ngo/offers" className="inline-flex items-center gap-1 text-sm font-semibold text-emerald hover:text-emerald-dark">
              All offers <ArrowRight className="size-4" aria-hidden />
            </Link>
          }
        />
        <div className="mt-3 border-t border-line">
          <ClaimList items={action.slice(0, 5)} empty={{ title: "You're all caught up", body: "New offers from businesses will appear here." }} />
        </div>
      </Panel>
    </>
  );
}

export function NgoOffers() {
  const { items } = useNgoData();
  const groups: { title: string; desc: string; match: (c: DonationClaim) => boolean; empty: string }[] = [
    { title: "Offers awaiting your response", desc: "Businesses offered you these donations", match: (c) => c.status === "offered", empty: "No offers waiting right now." },
    {
      title: "To collect",
      desc: "At pickup, enter the 6-digit code the business shows you",
      match: (c) => c.status === "accepted",
      empty: "Nothing to collect right now.",
    },
    { title: "In transit", desc: "Confirm receipt and the exact quantity received", match: (c) => c.status === "picked_up", empty: "Nothing in transit." },
    {
      title: "Confirm distribution",
      desc: "Tell donors how many meals reached people",
      match: (c) => c.status === "received" && !c.distributedAt,
      empty: "Every received donation has a confirmed distribution.",
    },
  ];
  return (
    <>
      <PageHeader title="Offers & Pickups" description="Your organization's live donation pipeline: offer, verified pickup, receipt and distribution." />
      <div className="space-y-6">
        {groups.map((g) => {
          const list = items.filter((i) => g.match(i.claim));
          return (
            <Panel key={g.title}>
              <PanelHeader title={`${g.title} (${list.length})`} description={g.desc} />
              <div className="mt-3 border-t border-line">
                <ClaimList items={list} empty={{ title: g.empty, body: "This list updates automatically." }} />
              </div>
            </Panel>
          );
        })}
      </div>
    </>
  );
}

export function NgoAvailable() {
  const { ready, donations, ngo, ngoId } = useNgoData();
  const now = useNow();
  const toast = useToast();
  const [accepting, setAccepting] = useState<Donation | null>(null);
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);

  const list = donations
    .filter((d) => donationOpen(d, now) && getInventory(d).donationAvailable > 0)
    .filter((d) => !ngo || ngo.acceptedCategories.includes(d.category))
    .filter((d) => !d.claims.some((c) => c.ngoId === ngoId && OPEN_CLAIM.includes(c.status)))
    .sort((a, b) => a.expiresAt.localeCompare(b.expiresAt));

  const open = (d: Donation) => {
    setAccepting(d);
    setQty(getInventory(d).donationAvailable);
  };

  const confirm = async () => {
    if (!accepting || !ngoId) return;
    setBusy(true);
    const res = await claimDonation(accepting.id, ngoId, qty);
    setBusy(false);
    if (!res.ok) {
      toast({ title: "Couldn't accept", description: res.error, variant: "error" });
      return;
    }
    toast({ title: "Donation accepted", description: `${formatQuantity(qty, accepting.unit)} of ${accepting.title}, free of charge. See it under Offers & Pickups.`, variant: "success" });
    setAccepting(null);
  };

  const max = accepting ? getInventory(accepting).donationAvailable : 1;

  return (
    <>
      <PageHeader
        title="Available Donations"
        description="Food businesses have set these aside for charity. You only see the donated portion, and it's always free. Only food types your organization accepts are shown."
      />
      {!ready ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton h-80 rounded-3xl" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <Panel>
          <EmptyState icon={<SearchX aria-hidden />} title="No open donations right now" description="When businesses list surplus food that matches what you accept, it appears here." />
        </Panel>
      ) : (
        <div className="stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {list.map((d) => (
            <DonationCard key={d.id} donation={d} now={now} view="ngo" onClaim={open} href="/ngo/donations" />
          ))}
        </div>
      )}
      {accepting && (
        <Dialog
          open
          onClose={() => !busy && setAccepting(null)}
          title={`Accept ${accepting.title}`}
          description={`${accepting.donor.name} · ${accepting.pickup.address}, ${accepting.pickup.area}. Collect before ${formatDateTime(accepting.expiresAt)}.`}
          footer={
            <>
              <Button variant="secondary" onClick={() => setAccepting(null)} disabled={busy}>
                Cancel
              </Button>
              <Button onClick={confirm} loading={busy} disabled={qty < 1 || qty > max}>
                Accept {formatQuantity(qty, accepting.unit)}
              </Button>
            </>
          }
        >
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line p-4">
            <div>
              <p className="text-sm font-semibold">How much can you take?</p>
              <p className="text-xs text-muted">{formatQuantity(max, accepting.unit)} available · free for NGOs</p>
            </div>
            <QuantityStepper value={qty} min={1} max={max} onChange={setQty} label="Quantity to accept" />
          </div>
          <p className="mt-3 pb-2 text-xs text-muted">Accepting is a commitment to collect on time. The donation is complete only after you confirm receipt.</p>
        </Dialog>
      )}
    </>
  );
}

export function NgoHistory() {
  const { items } = useNgoData();
  const done = items.filter((i) => i.claim.status === "received" || i.claim.status === "declined" || i.claim.status === "released");
  return (
    <>
      <PageHeader title="Received Food" description="Your organization's completed and closed donations, with the quantity you confirmed on receipt." />
      <Panel className="overflow-hidden">
        {done.length === 0 ? (
          <EmptyState icon={<PackageCheck aria-hidden />} title="No history yet" description="Completed donations appear here after you confirm receipt." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs text-muted">
                  <th className="px-5 py-3 font-semibold">Food</th>
                  <th className="px-3 py-3 font-semibold">From</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-3 py-3 text-right font-semibold">Claimed</th>
                  <th className="px-3 py-3 text-right font-semibold">Received</th>
                  <th className="px-3 py-3 text-right font-semibold">Meals served</th>
                  <th className="px-5 py-3 text-right font-semibold">Updated</th>
                </tr>
              </thead>
              <tbody>
                {done.map(({ donation: d, claim: c }) => (
                  <tr key={c.id} className="border-b border-line/70 last:border-0">
                    <td className="px-5 py-3 font-semibold">{d.title}</td>
                    <td className="px-3 py-3 text-muted">{d.donor.name}</td>
                    <td className="px-3 py-3">
                      <ClaimBadge status={c.status} />
                    </td>
                    <td className="px-3 py-3 text-right tabular">{formatQuantity(c.quantity, d.unit)}</td>
                    <td className="px-3 py-3 text-right font-semibold tabular">
                      {c.status === "received" ? formatQuantity(c.receivedQuantity ?? c.quantity, d.unit) : "—"}
                      {c.status === "received" && c.receivedQuantity !== undefined && c.receivedQuantity < c.quantity && (
                        <span className="ml-1 text-xs font-medium text-warning-ink">({c.quantity - c.receivedQuantity} short)</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right tabular">
                      {c.distributedAt ? (
                        <span className="font-semibold text-emerald">{formatNumber(c.distributedMeals ?? 0)}</span>
                      ) : c.status === "received" ? (
                        <Link href="/ngo/offers" className="text-xs font-semibold text-warning-ink hover:underline">
                          Confirm
                        </Link>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-5 py-3 text-right text-muted">{formatDateTime(c.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}
