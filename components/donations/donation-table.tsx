"use client";

import { ChevronRight, MapPin } from "lucide-react";
import Link from "next/link";
import { ListingStatusBadge, ModeBadge, UrgencyBadge } from "@/components/ui/badge";
import { FoodArt } from "@/components/ui/food-art";
import { CATEGORY_META, getUrgency } from "@/lib/constants";
import { usePreferences } from "@/lib/hooks";
import { listingStatus } from "@/lib/inventory";
import type { Donation } from "@/lib/types";
import { cn, formatQuantity } from "@/lib/utils";
import { ExpiryText, isUrgentOpen } from "./donation-parts";
import { AllocationBar, AllocationSummary } from "./inventory-parts";

export function DonationTable({ donations, now, showDonor = true }: { donations: Donation[]; now: number; showDonor?: boolean }) {
  const { display } = usePreferences();
  const pad = display.compactTables ? "py-2" : "py-3.5";

  return (
    <>
      {/* Desktop / tablet table */}
      <div className="relative hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-line text-xs font-semibold text-muted">
              <th scope="col" className="py-3 pl-5 pr-3 font-semibold sm:pl-6">Batch</th>
              {showDonor && <th scope="col" className="px-3 py-3 font-semibold">Business</th>}
              <th scope="col" className="px-3 py-3 font-semibold">Inventory</th>
              <th scope="col" className="px-3 py-3 font-semibold">Deadline</th>
              <th scope="col" className="px-3 py-3 font-semibold">Status</th>
              <th scope="col" className="w-10 py-3 pr-5"><span className="sr-only">Open</span></th>
            </tr>
          </thead>
          <tbody>
            {donations.map((d) => {
              const urgent = isUrgentOpen(d, now);
              return (
                <tr key={d.id} className="group relative border-b border-line/70 transition-colors last:border-0 hover:bg-ivory/70">
                  <td className={cn("pl-5 pr-3 sm:pl-6", pad)}>
                    <div className="flex items-center gap-3">
                      {urgent && <span className="absolute inset-y-2 left-0 w-[3px] rounded-r bg-warning" aria-hidden />}
                      <FoodArt category={d.category} image={d.image} alt="" className={cn("shrink-0 rounded-lg", display.compactTables ? "size-8" : "size-10")} />
                      <div className="min-w-0">
                        <Link href={`/dashboard/donations/${d.id}`} className="block max-w-[240px] truncate font-semibold text-ink after:absolute after:inset-0 hover:text-emerald focus-visible:outline-none">
                          {d.title}
                        </Link>
                        <p className="flex items-center gap-1.5 text-xs text-muted">
                          {d.id} · {CATEGORY_META[d.category].short}
                        </p>
                      </div>
                    </div>
                  </td>
                  {showDonor && (
                    <td className={cn("px-3", pad)}>
                      <p className="max-w-[180px] truncate font-medium text-ink/90">{d.donor.name}</p>
                      <p className="flex items-center gap-1 text-xs text-muted">
                        <MapPin className="size-3" aria-hidden /> {d.pickup.area}
                      </p>
                    </td>
                  )}
                  <td className={cn("min-w-[190px] px-3", pad)}>
                    <div className="mb-1.5 flex items-center gap-2">
                      <ModeBadge mode={d.mode} className="h-5 px-1.5 text-[11px]" />
                      <span className="text-xs text-ink/80 tabular">{formatQuantity(d.quantity, d.unit)}</span>
                    </div>
                    <AllocationBar donation={d} height="h-1.5" />
                    <AllocationSummary donation={d} className="mt-1 text-[11px]" />
                  </td>
                  <td className={cn("px-3", pad)}>
                    <ExpiryText donation={d} now={now} />
                  </td>
                  <td className={cn("px-3", pad)}>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <ListingStatusBadge status={listingStatus(d, now)} />
                      {urgent && <UrgencyBadge urgency={getUrgency(d.expiresAt, now)} />}
                    </div>
                  </td>
                  <td className={cn("pr-5", pad)}>
                    <ChevronRight className="size-4 text-subtle transition group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile list */}
      <ul className="divide-y divide-line md:hidden">
        {donations.map((d) => (
          <li key={d.id}>
            <Link href={`/dashboard/donations/${d.id}`} className="flex items-center gap-3 px-4 py-3.5 transition active:bg-ivory">
              <FoodArt category={d.category} image={d.image} alt="" className="size-12 shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{d.title}</p>
                <p className="truncate text-xs text-muted">
                  {formatQuantity(d.quantity, d.unit)} · {d.donor.name}
                </p>
                <AllocationBar donation={d} height="h-1" className="mt-1.5" />
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <ListingStatusBadge status={listingStatus(d, now)} />
                  <ModeBadge mode={d.mode} />
                </div>
              </div>
              <ChevronRight className="size-4 shrink-0 text-subtle" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="divide-y divide-line">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-6 py-4">
          <div className="skeleton size-10 rounded-lg" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-3 w-48 rounded" />
            <div className="skeleton h-2.5 w-28 rounded" />
          </div>
          <div className="skeleton hidden h-6 w-20 rounded-md sm:block" />
        </div>
      ))}
    </div>
  );
}
