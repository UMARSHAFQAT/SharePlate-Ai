"use client";

import Link from "next/link";
import { ACTIVITY_ICON } from "@/components/ui/badge";
import type { Donation, StatusEvent } from "@/lib/types";
import { cn, formatRelative } from "@/lib/utils";

const CHANNEL_LABEL = { batch: "Batch", sale: "Sale", donation: "Donation" } as const;

export function ActivityFeed({ donations, now, limit = 7 }: { donations: Donation[]; now: number; limit?: number }) {
  const events = donations
    .flatMap((d) => d.history.map((ev) => ({ ev, donation: d })))
    .sort((a, b) => new Date(b.ev.at).getTime() - new Date(a.ev.at).getTime())
    .slice(0, limit);

  if (!events.length) return <p className="px-6 py-8 text-sm text-muted">No activity yet.</p>;

  return (
    <ol className="px-5 pb-5 pt-4 sm:px-6">
      {events.map(({ ev, donation }, i) => (
        <ActivityItem key={ev.id} event={ev} donation={donation} now={now} last={i === events.length - 1} />
      ))}
    </ol>
  );
}

function ActivityItem({ event, donation, now, last }: { event: StatusEvent; donation: Donation; now: number; last: boolean }) {
  const Icon = ACTIVITY_ICON[event.type];
  const done = event.type === "received" || event.type === "sale_collected";
  return (
    <li className="relative flex gap-3 pb-5 last:pb-0">
      {!last && <span className="absolute bottom-0 left-[13px] top-8 w-px bg-line" aria-hidden />}
      <span className={cn("relative grid size-7 shrink-0 place-items-center rounded-full ring-4 ring-white", done ? "bg-forest text-lime" : "bg-sand text-forest")}>
        <Icon className="size-3.5" aria-hidden strokeWidth={2.2} />
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="text-[13px] leading-snug text-ink">
          <Link href={`/dashboard/donations/${donation.id}`} className="font-semibold hover:text-emerald">
            {donation.title}
          </Link>{" "}
          <span className={cn("text-xs font-semibold", event.channel === "sale" ? "text-tangerine-dark" : event.channel === "donation" ? "text-emerald" : "text-muted")}>
            · {CHANNEL_LABEL[event.channel]}
          </span>
        </p>
        <p className="mt-0.5 truncate text-xs text-muted">{event.note}</p>
      </div>
      <time dateTime={event.at} className="shrink-0 pt-0.5 text-[11px] text-subtle tabular">
        {formatRelative(event.at, now)}
      </time>
    </li>
  );
}
