import { minutesLeft, pickupAtRisk, SAFETY_REASON_LABEL } from "./accountability";
import { getUrgency } from "./constants";
import { getInventory, isLive } from "./inventory";
import type { ActivityType, Donation, Preferences } from "./types";
import { formatQuantity, formatRelative } from "./utils";

export type NotificationKind = "urgent" | "status" | "match";

export interface DemoNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  at: string;
  href: string;
  type?: ActivityType;
}

const ACTIVITY_TITLE: Partial<Record<ActivityType, string>> = {
  listed: "Listed",
  published: "Published",
  reserved: "New reservation",
  sale_collected: "Sale collected",
  reservation_cancelled: "Reservation cancelled",
  offered: "Offer sent to NGO",
  accepted: "NGO accepted",
  declined: "NGO declined",
  picked_up: "Pickup confirmed",
  received: "Receipt confirmed",
  released: "Claim released",
  cancelled: "Listing cancelled",
  distributed: "Meals served",
  safety_reported: "Safety issue reported",
  case_resolved: "Case closed",
};

/** Who is looking: alerts are scoped to their own listings or claims. */
export interface NotificationViewer {
  role: string;
  ngoId?: string;
}

/** Notifications are derived from the demo data, so they react to actions. */
export function deriveNotifications(donations: Donation[], prefs: Preferences, now = Date.now(), viewer?: NotificationViewer): DemoNotification[] {
  const items: DemoNotification[] = [];

  // Missed-pickup alerts: warn BEFORE the deadline passes, and again if it was missed.
  if (prefs.notifications.urgentAlerts) {
    const isNgo = viewer?.role === "ngo";
    const isBusiness = viewer?.role === "business";
    for (const d of donations) {
      if (d.cancelledAt || d.draft) continue;
      if (isBusiness && !d.ownedByCurrentUser) continue;
      for (const c of d.claims) {
        if (isNgo && c.ngoId !== viewer?.ngoId) continue;
        const left = minutesLeft(d, now);
        const href = isNgo ? "/ngo/offers" : viewer?.role === "admin" ? "/admin/escalations" : `/dashboard/donations/${d.id}`;
        if (pickupAtRisk(d, c, now)) {
          items.push({
            id: `pickup-risk-${c.id}`,
            kind: "urgent",
            title: `Pickup at risk · ${d.title}`,
            body: isNgo
              ? `Collect ${formatQuantity(c.quantity, d.unit)} within ${left} min, or release it so another NGO can.`
              : `${formatQuantity(c.quantity, d.unit)} not collected yet, ${left} min before the food expires.`,
            at: new Date(new Date(d.expiresAt).getTime() - 60 * 6e4).toISOString(),
            href,
          });
        } else if (c.status === "accepted" && left <= 0 && left > -36 * 60) {
          items.push({
            id: `pickup-missed-${c.id}`,
            kind: "urgent",
            title: `Pickup missed · ${d.title}`,
            body: `${formatQuantity(c.quantity, d.unit)} were accepted but not collected before the safe collection time.`,
            at: d.expiresAt,
            href,
          });
        }
      }
      if (!isNgo) {
        for (const r of d.safetyReports ?? []) {
          if (now - new Date(r.createdAt).getTime() > 72 * 36e5) continue;
          if ((d.caseResolutions ?? []).some((x) => x.caseId === `safety:${r.id}`)) continue;
          items.push({
            id: `safety-${r.id}`,
            kind: "urgent",
            title: `Safety report · ${d.title}`,
            body: `${SAFETY_REASON_LABEL[r.reason]} — reported by ${r.reportedBy}`,
            at: r.createdAt,
            href: viewer?.role === "admin" ? "/admin/escalations" : `/dashboard/donations/${d.id}`,
          });
        }
      }
    }
  }

  if (prefs.notifications.urgentAlerts) {
    for (const d of donations) {
      if (!isLive(d, now)) continue;
      const open = getInventory(d).donationAvailable;
      if (open > 0 && getUrgency(d.expiresAt, now) === "critical") {
        items.push({
          id: `urgent-${d.id}`,
          kind: "urgent",
          title: `${d.title} needs an NGO`,
          body: `${formatQuantity(open, d.unit)} for donation · expires ${formatRelative(d.expiresAt, now)}`,
          at: d.createdAt,
          href: `/dashboard/matching?donation=${d.id}`,
        });
      }
    }
  }

  if (prefs.notifications.statusUpdates) {
    for (const d of donations) {
      for (const ev of d.history) {
        if (now - new Date(ev.at).getTime() > 36 * 36e5) continue;
        if ((ev.type === "listed" || ev.type === "draft_saved") && !d.ownedByCurrentUser) continue;
        const title = ACTIVITY_TITLE[ev.type];
        if (!title) continue;
        items.push({
          id: ev.id,
          kind: "status",
          type: ev.type,
          title: `${d.title} · ${title}`,
          body: ev.note,
          at: ev.at,
          href: `/dashboard/donations/${d.id}`,
        });
      }
    }
  }

  // Urgent alerts (pickups at risk, safety reports) stay pinned above routine updates.
  return items
    .sort((a, b) => Number(b.kind === "urgent") - Number(a.kind === "urgent") || new Date(b.at).getTime() - new Date(a.at).getTime())
    .slice(0, 12);
}
