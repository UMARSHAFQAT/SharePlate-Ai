"use client";

import { Clock } from "lucide-react";
import { getUrgency } from "@/lib/constants";
import { isLive, listingStatus } from "@/lib/inventory";
import type { Donation } from "@/lib/types";
import { cn, expiryLabel } from "@/lib/utils";

/** Expiry text, colour-coded for urgency but always readable as text. */
export function ExpiryText({ donation, now, className }: { donation: Donation; now: number; className?: string }) {
  const status = listingStatus(donation, now);
  const terminal = status === "completed" || status === "cancelled";
  const urgency = getUrgency(donation.expiresAt, now);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap text-[13px] tabular",
        terminal
          ? "text-subtle"
          : urgency === "critical" || urgency === "expired"
            ? "font-semibold text-danger-ink"
            : urgency === "high"
              ? "font-medium text-warning-ink"
              : "text-muted",
        className,
      )}
    >
      <Clock className="size-3.5 shrink-0" aria-hidden />
      {terminal ? "Closed" : expiryLabel(donation.expiresAt, now)}
    </span>
  );
}

/** A live batch (open stock) that expires within the next few hours. */
export function isUrgentOpen(donation: Donation, now: number) {
  if (!isLive(donation, now)) return false;
  const u = getUrgency(donation.expiresAt, now);
  return u === "critical" || u === "high";
}
