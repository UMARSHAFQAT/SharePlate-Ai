import { resolveLahoreCoords } from "../locations";
import type { DemoProfile, DisplayPreferences, NotificationPreferences, Preferences } from "../types";
import { sleep } from "../utils";
import { demoStore } from "./demo-store";
import { apiRequest } from "./http";

interface ProfileApiResponse {
  profile: DemoProfile;
  preferences: Preferences;
  readNotificationIds: string[];
}

function syncPreferencesPatch(patch: {
  preferences?: {
    notifications?: Record<string, boolean>;
    display?: Record<string, boolean>;
    business?: { commissionRate: number };
  };
  readNotificationIds?: string[];
}) {
  if (!demoStore.isRemote()) return;
  void apiRequest<ProfileApiResponse>("/api/profile", {
    method: "PATCH",
    body: JSON.stringify(patch),
  }).then((res) => {
    if (res.ok) demoStore.setServerSnapshot(res.data, { broadcast: true });
  });
}

export async function updateProfile(
  patch: Partial<Omit<DemoProfile, "organization">> & {
    organization?: Partial<DemoProfile["organization"]>;
  },
) {
  await demoStore.readyPromise();
  if (demoStore.isRemote()) {
    const res = await apiRequest<ProfileApiResponse>("/api/profile", {
      method: "PATCH",
      body: JSON.stringify({ profile: patch }),
    });
    if (res.ok) {
      demoStore.setServerSnapshot(res.data, { broadcast: true });
      return { ok: true as const };
    }
    return { ok: false as const, error: res.error };
  }

  await sleep(500);
  demoStore.update((s) => {
    const orgPatch = patch.organization;
    const nextArea = orgPatch?.area ?? s.profile.organization.area;
    const nextAddress = orgPatch?.address ?? s.profile.organization.address;
    const coords =
      orgPatch?.area !== undefined || orgPatch?.address !== undefined
        ? resolveLahoreCoords(nextArea, nextAddress, s.profile.organization)
        : { lat: s.profile.organization.lat, lng: s.profile.organization.lng };
    return {
      ...s,
      profile: {
        ...s.profile,
        ...patch,
        organization: { ...s.profile.organization, ...orgPatch, ...coords },
      },
    };
  });
  return { ok: true as const };
}

export function setNotificationPreference(key: keyof NotificationPreferences, value: boolean) {
  demoStore.update((s) => ({
    ...s,
    preferences: { ...s.preferences, notifications: { ...s.preferences.notifications, [key]: value } },
  }));
  syncPreferencesPatch({ preferences: { notifications: { [key]: value } } });
}

export function setDisplayPreference(key: keyof DisplayPreferences, value: boolean) {
  demoStore.update((s) => ({
    ...s,
    preferences: { ...s.preferences, display: { ...s.preferences.display, [key]: value } },
  }));
  syncPreferencesPatch({ preferences: { display: { [key]: value } } });
}

export function markNotificationsRead(ids: string[]) {
  demoStore.update((s) => ({
    ...s,
    readNotificationIds: Array.from(new Set([...s.readNotificationIds, ...ids])).slice(-200),
  }));
  syncPreferencesPatch({ readNotificationIds: ids });
}

/** Illustrative commission used in revenue reports (a proposed example, not an established rate). */
export function setCommissionRate(rate: number) {
  const safe = Math.min(0.5, Math.max(0, rate));
  demoStore.update((s) => ({
    ...s,
    preferences: { ...s.preferences, business: { ...s.preferences.business, commissionRate: safe } },
  }));
  syncPreferencesPatch({ preferences: { business: { commissionRate: safe } } });
}
