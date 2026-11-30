import {
  BadgeCheck,
  Ban,
  CheckCheck,
  CircleDashed,
  CircleDot,
  Clock,
  FilePen,
  FlaskConical,
  Hand,
  HandHeart,
  Hourglass,
  PackageCheck,
  Rocket,
  RotateCcw,
  ShieldAlert,
  ShieldQuestion,
  ShoppingBag,
  Split,
  Store,
  TimerOff,
  Truck,
  TriangleAlert,
  Users,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { CLAIM_META, LISTING_STATUS_META, MODE_META, RESERVATION_META, URGENCY_META } from "@/lib/constants";
import type { ActivityType, ClaimStatus, ListingMode, ListingStatus, ReservationStatus, UrgencyLevel, VerificationStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

export function Badge({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-md px-2 text-xs font-semibold ring-1 ring-inset [&_svg]:size-3.5 [&_svg]:shrink-0",
        className,
      )}
    >
      {children}
    </span>
  );
}

export const LISTING_ICON: Record<ListingStatus, LucideIcon> = {
  draft: FilePen,
  available: CircleDot,
  partially_reserved: Hand,
  fully_reserved: CheckCheck,
  donation_pending: Hourglass,
  partially_completed: Truck,
  completed: PackageCheck,
  expired: TimerOff,
  cancelled: Ban,
};

export function ListingStatusBadge({ status, className }: { status: ListingStatus; className?: string }) {
  const meta = LISTING_STATUS_META[status];
  const Icon = LISTING_ICON[status];
  return (
    <Badge className={cn(meta.badge, className)}>
      <Icon aria-hidden strokeWidth={2.2} />
      {meta.label}
    </Badge>
  );
}

export const CLAIM_ICON: Record<ClaimStatus, LucideIcon> = {
  offered: Hourglass,
  accepted: HandHeart,
  picked_up: Truck,
  received: PackageCheck,
  declined: XCircle,
  released: RotateCcw,
};

export function ClaimBadge({ status, className }: { status: ClaimStatus; className?: string }) {
  const meta = CLAIM_META[status];
  const Icon = CLAIM_ICON[status];
  return (
    <Badge className={cn(meta.badge, className)}>
      <Icon aria-hidden strokeWidth={2.2} />
      {meta.label}
    </Badge>
  );
}

const RESERVATION_ICON: Record<ReservationStatus, LucideIcon> = { reserved: ShoppingBag, completed: PackageCheck, cancelled: Ban };

export function ReservationBadge({ status, className }: { status: ReservationStatus; className?: string }) {
  const meta = RESERVATION_META[status];
  const Icon = RESERVATION_ICON[status];
  return (
    <Badge className={cn(meta.badge, className)}>
      <Icon aria-hidden strokeWidth={2.2} />
      {meta.label}
    </Badge>
  );
}

export const MODE_ICON: Record<ListingMode, LucideIcon> = { sell: Store, donate: HandHeart, split: Split };

export function ModeBadge({ mode, className }: { mode: ListingMode; className?: string }) {
  const meta = MODE_META[mode];
  const Icon = MODE_ICON[mode];
  return (
    <Badge className={cn(meta.badge, className)}>
      <Icon aria-hidden strokeWidth={2.2} />
      {meta.label}
    </Badge>
  );
}

export const ACTIVITY_ICON: Record<ActivityType, LucideIcon> = {
  listed: CircleDot,
  draft_saved: FilePen,
  published: Rocket,
  reserved: ShoppingBag,
  sale_collected: Store,
  reservation_cancelled: Ban,
  offered: Hourglass,
  accepted: HandHeart,
  declined: XCircle,
  picked_up: Truck,
  received: PackageCheck,
  released: RotateCcw,
  cancelled: Ban,
  distributed: Users,
  safety_reported: ShieldAlert,
  case_resolved: BadgeCheck,
};

export function UrgencyBadge({ urgency, className }: { urgency: UrgencyLevel; className?: string }) {
  const meta = URGENCY_META[urgency];
  const Icon = urgency === "critical" || urgency === "expired" ? TriangleAlert : Clock;
  return (
    <Badge className={cn(meta.badge, className)}>
      <Icon aria-hidden strokeWidth={2.2} />
      {meta.label}
    </Badge>
  );
}

const VERIFICATION = {
  verified: { label: "Verified", icon: BadgeCheck, cls: "bg-lime-soft text-forest ring-emerald/25" },
  pending: { label: "Review pending", icon: CircleDashed, cls: "bg-warning-soft text-warning-ink ring-warning/30" },
  unverified: { label: "Not reviewed", icon: ShieldQuestion, cls: "bg-stone-100 text-stone-600 ring-stone-500/20" },
} as const;

export function VerificationBadge({ status, className }: { status: VerificationStatus; className?: string }) {
  const v = VERIFICATION[status];
  const Icon = v.icon;
  return (
    <Badge className={cn(v.cls, className)}>
      <Icon aria-hidden strokeWidth={2.2} />
      {v.label}
    </Badge>
  );
}

export function DemoBadge({ className, label = "Demo data" }: { className?: string; label?: string }) {
  return (
    <Badge className={cn("bg-sand text-muted ring-line-strong", className)}>
      <FlaskConical aria-hidden strokeWidth={2.2} />
      {label}
    </Badge>
  );
}
