import type { DemoProfile, DisplayPreferences, NotificationPreferences } from "../types";
import { sleep } from "../utils";
import { demoStore } from "./demo-store";

export async function updateProfile(patch: Partial<Omit<DemoProfile, "organization">> & {
  organization?: Partial<DemoProfile["organization"]>;
}) {
  await sleep(500);
  demoStore.update((s) => ({
    ...s,
    profile: {
      ...s.profile,
      ...patch,
      organization: { ...s.profile.organization, ...patch.organization },
    },
  }));
  return { ok: true as const };
}

export function setNotificationPreference(key: keyof NotificationPreferences, value: boolean) {
  demoStore.update((s) => ({
    ...s,
    preferences: { ...s.preferences, notifications: { ...s.preferences.notifications, [key]: value } },
  }));
}

export function setDisplayPreference(key: keyof DisplayPreferences, value: boolean) {
  demoStore.update((s) => ({
    ...s,
    preferences: { ...s.preferences, display: { ...s.preferences.display, [key]: value } },
  }));
}

export function markNotificationsRead(ids: string[]) {
  demoStore.update((s) => ({
    ...s,
    readNotificationIds: Array.from(new Set([...s.readNotificationIds, ...ids])).slice(-200),
  }));
}

/** Illustrative commission used in revenue reports (a proposed example, not an established rate). */
export function setCommissionRate(rate: number) {
  const safe = Math.min(0.5, Math.max(0, rate));
  demoStore.update((s) => ({
    ...s,
    preferences: { ...s.preferences, business: { ...s.preferences.business, commissionRate: safe } },
  }));
}
