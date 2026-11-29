"use client";

import { ArrowUpRight, FilePen, Hand, HandHeart, MapPin, Package } from "lucide-react";
import Link from "next/link";
import { ClaimBadge, ListingStatusBadge, ModeBadge, UrgencyBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FoodArt } from "@/components/ui/food-art";
import { CATEGORY_META, OPEN_CLAIM, getUrgency } from "@/lib/constants";
import { donationOpen, getInventory, listingStatus } from "@/lib/inventory";
import type { Donation, DonationClaim } from "@/lib/types";
import { cn, formatQuantity } from "@/lib/utils";
import { ExpiryText, isUrgentOpen } from "./donation-parts";
import { AllocationBar, AllocationSummary } from "./inventory-parts";

/**
 * - business view: whole batch, both channels.
 * - ngo view: only the donation allocation; the sale side is summarised, never priced.
 */
export function DonationCard({
  donation,
  now,
  onClaim,
  view = "business",
  ngoClaim,
  href,
}: {
  donation: Donation;
  now: number;
  onClaim?: (d: Donation) => void;
  view?: "business" | "ngo";
  /** The viewing NGO's claim on this batch, if any. */
  ngoClaim?: DonationClaim;
  /** Where the card links. Defaults to the business listing page. */
  href?: string;
}) {
  const link = href ?? `/dashboard/donations/${donation.id}`;
  const urgency = getUrgency(donation.expiresAt, now);
  const urgent = isUrgentOpen(donation, now);
  const inv = getInventory(donation);
  const status = listingStatus(donation, now);
  const claimable = view === "ngo" && Boolean(onClaim) && donationOpen(donation, now) && inv.donationAvailable > 0 && !(ngoClaim && OPEN_CLAIM.includes(ngoClaim.status));

  return (
    <article
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-2xl border bg-white shadow-soft transition duration-200 hover:-translate-y-0.5 hover:shadow-lift",
        urgent ? "border-warning/50" : "border-line",
      )}
    >
      <div className="relative">
        <FoodArt category={donation.category} image={donation.image} alt={donation.title} className="h-36 w-full" />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {view === "ngo" ? (
            ngoClaim ? <ClaimBadge status={ngoClaim.status} className="bg-white/95 shadow-soft" /> : <ModeBadge mode={donation.mode} className="shadow-soft" />
          ) : (
            <ListingStatusBadge status={status} className="bg-white/95 shadow-soft" />
          )}
          {urgent && <UrgencyBadge urgency={urgency} className="bg-white/95 shadow-soft" />}
        </div>
        {view === "business" && <ModeBadge mode={donation.mode} className="absolute bottom-3 left-3 shadow-soft" />}
        <span className="absolute bottom-3 right-3 rounded-md bg-white/90 px-1.5 py-0.5 text-[11px] font-semibold text-ink/70 backdrop-blur">
          {CATEGORY_META[donation.category].short}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="text-[15px] font-bold leading-snug">
          <Link href={link} className="hover:text-emerald focus-visible:outline-none after:absolute after:inset-0">
            {donation.title}
          </Link>
        </h3>
        <p className="mt-0.5 truncate text-[13px] text-muted">{donation.donor.name}</p>
        <dl className="mt-3 space-y-1.5 text-[13px] text-ink/80">
          <div className="flex items-center gap-1.5">
            <dt className="sr-only">{view === "ngo" ? "Donation quantity" : "Batch quantity"}</dt>
            {view === "ngo" ? <HandHeart className="size-3.5 text-emerald" aria-hidden /> : <Package className="size-3.5 text-subtle" aria-hidden />}
            <dd className="tabular">
              {view === "ngo" ? (
                ngoClaim ? (
                  <>
                    <span className="font-semibold text-ink">{formatQuantity(ngoClaim.quantity, donation.unit)}</span> claimed · free
                  </>
                ) : (
                  <>
                    <span className="font-semibold text-ink">{formatQuantity(inv.donationAvailable, donation.unit)}</span> of {inv.donationAllocated} free for NGOs
                  </>
                )
              ) : (
                formatQuantity(donation.quantity, donation.unit)
              )}
            </dd>
          </div>
          <div className="flex items-center gap-1.5">
            <dt className="sr-only">Pickup location</dt>
            <MapPin className="size-3.5 text-subtle" aria-hidden />
            <dd className="truncate">{donation.pickup.area}</dd>
          </div>
          <div>
            <dt className="sr-only">Safe collection deadline</dt>
            <dd>
              <ExpiryText donation={donation} now={now} />
            </dd>
          </div>
        </dl>
        {view === "ngo" ? (
          <div className="mt-3">
            <AllocationBar donation={donation} channel="donation" height="h-1.5" />
            {donation.mode === "split" && <p className="mt-1.5 text-[11px] text-subtle">Split batch · part sold commercially, part for charity</p>}
          </div>
        ) : (
          <div className="mt-3">
            <AllocationBar donation={donation} height="h-1.5" />
            <AllocationSummary donation={donation} className="mt-2" />
          </div>
        )}
        <div className="relative z-10 mt-4 flex gap-2 border-t border-line pt-4">
          {claimable ? (
            <Button size="sm" className="flex-1" onClick={() => onClaim?.(donation)}>
              <Hand aria-hidden /> Accept
            </Button>
          ) : view === "business" && donation.draft && !donation.cancelledAt ? (
            <Link
              href={`/dashboard/donations/${donation.id}/edit`}
              className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-forest px-3 text-[13px] font-semibold text-white transition hover:bg-forest-700"
            >
              <FilePen className="size-3.5" aria-hidden /> Edit draft
            </Link>
          ) : null}
          <Link
            href={link}
            className={cn(
              "inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-line-strong px-3 text-[13px] font-semibold text-ink transition hover:bg-ivory",
              !claimable && !(view === "business" && donation.draft && !donation.cancelledAt) && "flex-1",
            )}
          >
            {view === "ngo" && ngoClaim && OPEN_CLAIM.includes(ngoClaim.status) ? "Manage" : "Details"} <ArrowUpRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      </div>
    </article>
  );
}

export function CardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white">
      <div className="skeleton h-36 rounded-none" />
      <div className="space-y-2.5 p-4">
        <div className="skeleton h-4 w-3/4 rounded" />
        <div className="skeleton h-3 w-1/2 rounded" />
        <div className="skeleton h-3 w-2/3 rounded" />
        <div className="skeleton mt-4 h-8 w-full rounded-lg" />
      </div>
    </div>
  );
}
