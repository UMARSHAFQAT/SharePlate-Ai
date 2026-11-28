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
};

/** Notifications are derived from the demo data, so they react to actions. */
export function deriveNotifications(donations: Donation[], prefs: Preferences, now = Date.now()): DemoNotification[] {
  const items: DemoNotification[] = [];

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

  return items.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()).slice(0, 12);
}
