"use client";

import { Check } from "lucide-react";
import { ACTIVITY_ICON, CLAIM_ICON } from "@/components/ui/badge";
import { CLAIM_FLOW, CLAIM_META } from "@/lib/constants";
import type { ActivityChannel, DonationClaim, StatusEvent } from "@/lib/types";
import { cn, formatDateTime } from "@/lib/utils";

const CHANNEL_TAG: Record<ActivityChannel, { label: string; cls: string }> = {
  batch: { label: "Batch", cls: "bg-sand text-ink/70" },
  sale: { label: "Sale", cls: "bg-tangerine-soft text-tangerine-dark" },
  donation: { label: "Donation", cls: "bg-mint text-emerald-dark" },
};

/** Traceable log of everything that happened to one batch, newest first. */
export function ActivityTimeline({ events, use24h, limit }: { events: StatusEvent[]; use24h: boolean; limit?: number }) {
  const list = [...events].sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
  if (!list.length) return <p className="text-sm text-muted">No activity yet.</p>;
  return (
    <ol>
      {list.map((ev, i) => {
        const Icon = ACTIVITY_ICON[ev.type];
        const tag = CHANNEL_TAG[ev.channel];
        const done = ev.type === "received" || ev.type === "sale_collected";
        return (
          <li key={ev.id} className="relative flex gap-3 pb-5 last:pb-0">
            {i < list.length - 1 && <span className="absolute bottom-0 left-[13px] top-8 w-px bg-line" aria-hidden />}
            <span className={cn("relative grid size-7 shrink-0 place-items-center rounded-full ring-4 ring-white", done ? "bg-forest text-lime" : "bg-sand text-forest")}>
              <Icon className="size-3.5" aria-hidden strokeWidth={2.2} />
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <p className="flex flex-wrap items-center gap-1.5 text-[13px] leading-snug text-ink">
                <span className={cn("rounded px-1.5 py-px text-[10px] font-bold uppercase tracking-wide", tag.cls)}>{tag.label}</span>
                {ev.note}
              </p>
              <p className="mt-0.5 text-xs text-subtle">
                <time dateTime={ev.at}>{formatDateTime(ev.at, use24h)}</time> · {ev.actor}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Horizontal Available → Accepted → Pickup Confirmed → Received stepper for one NGO claim. */
export function ClaimSteps({ claim }: { claim: DonationClaim }) {
  if (claim.status === "declined" || claim.status === "released" || claim.status === "offered") {
    return <p className="text-xs text-muted">{CLAIM_META[claim.status].description}</p>;
  }
  const reached = CLAIM_FLOW.indexOf(claim.status);
  return (
    <ol className="flex items-center gap-1" aria-label={`Progress: ${CLAIM_META[claim.status].label}`}>
      {CLAIM_FLOW.map((s, i) => {
        const done = i <= reached;
        const Icon = CLAIM_ICON[s];
        return (
          <li key={s} className="flex min-w-0 flex-1 items-center gap-1">
            <span
              className={cn(
                "grid size-6 shrink-0 place-items-center rounded-full border-2",
                i === reached ? "border-forest bg-forest text-lime" : done ? "border-emerald bg-emerald text-white" : "border-line-strong bg-white text-subtle",
              )}
            >
              {done && i !== reached ? <Check className="size-3" strokeWidth={3} aria-hidden /> : <Icon className="size-3" aria-hidden />}
            </span>
            <span className={cn("truncate text-[11px] font-semibold", done ? "text-ink" : "text-subtle")}>{CLAIM_META[s].label}</span>
            {i < CLAIM_FLOW.length - 1 && <span className={cn("h-0.5 min-w-2 flex-1 rounded-full", i < reached ? "bg-emerald" : "bg-line")} aria-hidden />}
          </li>
        );
      })}
    </ol>
  );
}
