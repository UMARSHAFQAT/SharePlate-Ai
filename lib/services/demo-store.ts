/**
 * Reactive client store.
 *
 * On browser startup it hydrates from `/api/state` (Supabase / PostgreSQL).
 * When Supabase is connected, it keeps multiple tabs and devices in sync via:
 * - Same-browser `BroadcastChannel` for instant cross-tab updates
 * - Lightweight `/api/state/version` polling + visibility/focus/online sync
 *
 * If Supabase environment variables are not configured yet (`503`), it falls
 * back gracefully to the in-browser localStorage demo dataset.
 */
import { z } from "zod";
import { generatePickupCode } from "../accountability";
import { STATE_VERSION, STORAGE_KEY } from "../constants";
import { DEFAULT_PREFERENCES, DEMO_PROFILE, SEED_NGOS, buildSeedDonations } from "../mock-data";
import { type DemoNotification, deriveNotifications } from "../notifications";
import type { DemoProfile, Donation, NGO, Preferences } from "../types";

export type BackendMode = "loading" | "supabase" | "demo";

export interface DemoState {
  ready: boolean;
  backend: BackendMode;
  backendError?: string;
  version: number;
  seededAt: number;
  donations: Donation[];
  ngos: NGO[];
  profile: DemoProfile;
  preferences: Preferences;
  readNotificationIds: string[];
  lastSyncedAt: number | null;
  liveSyncing: boolean;
}

type Listener = () => void;
type RemoteNotificationListener = (items: DemoNotification[]) => void;

type ServerStateResponse =
  | {
      ok: true;
      data: {
        mode: "supabase";
        donations: Donation[];
        ngos: NGO[];
        profile: DemoProfile;
        preferences: Preferences;
        readNotificationIds: string[];
        revision?: string;
      };
    }
  | { ok: false; error: string; code?: string };

const SYNC_CHANNEL_NAME = "shareplate-sync";
const TAB_ID =
  typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);

const SERVER_STATE: DemoState = {
  ready: false,
  backend: "loading",
  version: STATE_VERSION,
  seededAt: 0,
  donations: [],
  ngos: [],
  profile: DEMO_PROFILE,
  preferences: DEFAULT_PREFERENCES,
  readNotificationIds: [],
  lastSyncedAt: null,
  liveSyncing: false,
};

const persistedSchema = z.object({
  version: z.literal(STATE_VERSION),
  seededAt: z.number(),
  donations: z.array(
    z
      .object({
        id: z.string(),
        title: z.string(),
        mode: z.enum(["sell", "donate", "split"]),
        quantity: z.number(),
        saleQuantity: z.number(),
        donationQuantity: z.number(),
        expiresAt: z.string(),
        createdAt: z.string(),
        reservations: z.array(z.object({ id: z.string(), quantity: z.number(), status: z.string() }).loose()),
        claims: z.array(z.object({ id: z.string(), ngoId: z.string(), quantity: z.number(), status: z.string() }).loose()),
        history: z.array(z.object({ id: z.string(), type: z.string(), at: z.string() }).loose()),
        pickup: z.object({ lat: z.number(), lng: z.number(), address: z.string() }).loose(),
        donor: z.object({ id: z.string(), name: z.string() }).loose(),
      })
      .loose(),
  ),
  ngos: z.array(z.object({ id: z.string(), name: z.string(), lat: z.number(), lng: z.number() }).loose()),
  profile: z.object({ name: z.string(), email: z.string() }).loose(),
  preferences: z.object({
    notifications: z.record(z.string(), z.boolean()),
    display: z.record(z.string(), z.boolean()),
    business: z.object({ commissionRate: z.number().min(0).max(0.5) }).optional(),
  }),
  readNotificationIds: z.array(z.string()),
});

function seedLocalState(now = Date.now(), backendError?: string): DemoState {
  return {
    ready: true,
    backend: "demo",
    backendError,
    version: STATE_VERSION,
    seededAt: now,
    donations: withPickupCodes(buildSeedDonations(now)),
    ngos: structuredClone(SEED_NGOS),
    profile: structuredClone(DEMO_PROFILE),
    preferences: structuredClone(DEFAULT_PREFERENCES),
    readNotificationIds: [],
    lastSyncedAt: null,
    liveSyncing: false,
  };
}

/** Every live claim carries a handover code (older saved data and seed data may lack one). */
function withPickupCodes(donations: Donation[]): Donation[] {
  return donations.map((d) =>
    d.claims.some((c) => !c.pickupCode && (c.status === "offered" || c.status === "accepted"))
      ? { ...d, claims: d.claims.map((c) => (c.pickupCode || (c.status !== "offered" && c.status !== "accepted") ? c : { ...c, pickupCode: generatePickupCode() })) }
      : d,
  );
}

const shift = (iso: string | undefined, delta: number) =>
  iso ? new Date(new Date(iso).getTime() + delta).toISOString() : iso;

function rebase(target: DemoState, now: number): DemoState {
  const delta = now - target.seededAt;
  if (delta < 6 * 36e5) return target;
  return {
    ...target,
    seededAt: now,
    donations: target.donations.map((d) => ({
      ...d,
      createdAt: shift(d.createdAt, delta)!,
      expiresAt: shift(d.expiresAt, delta)!,
      preparedAt: shift(d.preparedAt, delta),
      cancelledAt: shift(d.cancelledAt, delta),
      safetyDeclaredAt: shift(d.safetyDeclaredAt, delta),
      pricing: d.pricing ? { ...d.pricing, pickupDeadline: shift(d.pricing.pickupDeadline, delta)! } : undefined,
      reservations: d.reservations.map((r) => ({ ...r, createdAt: shift(r.createdAt, delta)!, updatedAt: shift(r.updatedAt, delta)! })),
      claims: d.claims.map((c) => ({
        ...c,
        createdAt: shift(c.createdAt, delta)!,
        updatedAt: shift(c.updatedAt, delta)!,
        pickupVerifiedAt: shift(c.pickupVerifiedAt, delta),
        distributedAt: shift(c.distributedAt, delta),
      })),
      safetyReports: d.safetyReports?.map((r) => ({ ...r, createdAt: shift(r.createdAt, delta)! })),
      caseResolutions: d.caseResolutions?.map((r) => ({ ...r, at: shift(r.at, delta)! })),
      history: d.history.map((h) => ({ ...h, at: shift(h.at, delta)! })),
    })),
  };
}

function loadLocal(backendError?: string): DemoState {
  if (typeof window === "undefined") return SERVER_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return persistLocal(seedLocalState(Date.now(), backendError));
    const parsed = persistedSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return persistLocal(seedLocalState(Date.now(), backendError));
    const restored = {
      ...(parsed.data as unknown as Omit<DemoState, "ready" | "backend" | "lastSyncedAt" | "liveSyncing">),
      preferences: {
        notifications: { ...DEFAULT_PREFERENCES.notifications, ...parsed.data.preferences.notifications },
        display: { ...DEFAULT_PREFERENCES.display, ...parsed.data.preferences.display },
        business: { ...DEFAULT_PREFERENCES.business, ...parsed.data.preferences.business },
      },
      ready: true,
      backend: "demo",
      backendError,
      lastSyncedAt: null,
      liveSyncing: false,
    } as DemoState;
    const rebased = rebase(restored, Date.now());
    return { ...rebased, donations: withPickupCodes(rebased.donations) };
  } catch {
    return seedLocalState(Date.now(), backendError);
  }
}

function persistLocal(next: DemoState): DemoState {
  if (typeof window === "undefined") return next;
  try {
    const { ready: _ready, backend: _backend, backendError: _err, lastSyncedAt: _synced, liveSyncing: _live, ...rest } = next;
    void _ready;
    void _backend;
    void _err;
    void _synced;
    void _live;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(rest));
  } catch {
    // Storage unavailable (e.g. private mode).
  }
  return next;
}

let state: DemoState | null = null;
let hydrationPromise: Promise<void> | null = null;
let inFlightSync: Promise<{ changed: boolean }> | null = null;
let queuedForceSync = false;
let serverRevision: string | null = null;
let mutationEpoch = 0;
let syncListenersAttached = false;
let syncChannel: BroadcastChannel | null = null;

const listeners = new Set<Listener>();
const remoteNotificationListeners = new Set<RemoteNotificationListener>();

function emit() {
  listeners.forEach((l) => l());
}

function detectRemoteNotifications(prev: DemoState, next: DemoState): DemoNotification[] {
  if (!prev.ready) return [];
  const prevEventIds = new Set(prev.donations.flatMap((d) => d.history.map((h) => h.id)));
  const prevListingIds = new Set(prev.donations.map((d) => d.id));
  const readSet = new Set(next.readNotificationIds);
  const candidates = deriveNotifications(next.donations, next.preferences, Date.now());

  const fresh = candidates.filter((item) => {
    if (readSet.has(item.id)) return false;
    if (item.kind === "urgent") {
      return !prevListingIds.has(item.id.replace(/^urgent-/, ""));
    }
    return !prevEventIds.has(item.id);
  });

  // Suppress toast floods when bulk data changes (e.g., reset demo database).
  if (fresh.length === 0 || fresh.length > 3) return [];
  return fresh;
}

function notifyRemoteListeners(prev: DemoState, next: DemoState) {
  const alerts = detectRemoteNotifications(prev, next);
  if (alerts.length > 0) {
    remoteNotificationListeners.forEach((listener) => listener(alerts));
  }
}

function getChannel(): BroadcastChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return null;
  if (!syncChannel) {
    try {
      syncChannel = new BroadcastChannel(SYNC_CHANNEL_NAME);
    } catch {
      return null;
    }
  }
  return syncChannel;
}

function broadcastSync(reason: string) {
  const ch = getChannel();
  if (!ch) return;
  try {
    ch.postMessage({ sender: TAB_ID, reason, at: Date.now() });
  } catch {
    // Channel closed or unavailable.
  }
}

function syncDemoFromLocalStorage() {
  if (!state || state.backend !== "demo") return;
  const prev = state;
  const next = loadLocal(prev.backendError);
  state = next;
  notifyRemoteListeners(prev, next);
  emit();
}

function attachGlobalSyncListeners() {
  if (typeof window === "undefined" || syncListenersAttached) return;
  syncListenersAttached = true;

  const ch = getChannel();
  if (ch) {
    ch.addEventListener("message", (event: MessageEvent<{ sender?: string; reason?: string }>) => {
      if (!event.data || event.data.sender === TAB_ID) return;
      if (state?.backend === "supabase") {
        void demoStore.syncWithServer({ force: true, notifyRemote: true });
      } else if (state?.backend === "demo") {
        syncDemoFromLocalStorage();
      }
    });
  }

  window.addEventListener("storage", (event: StorageEvent) => {
    if (event.key === STORAGE_KEY && state?.backend === "demo") {
      syncDemoFromLocalStorage();
    }
  });
}

async function hydrateFromServer(): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const res = await fetch("/api/state", { cache: "no-store" });
    const json = (await res.json().catch(() => null)) as ServerStateResponse | null;

    if (res.ok && json?.ok) {
      serverRevision = json.data.revision ?? null;
      state = {
        ready: true,
        backend: "supabase",
        backendError: undefined,
        version: STATE_VERSION,
        seededAt: Date.now(),
        donations: json.data.donations,
        ngos: json.data.ngos,
        profile: json.data.profile,
        preferences: json.data.preferences,
        readNotificationIds: json.data.readNotificationIds,
        lastSyncedAt: Date.now(),
        liveSyncing: false,
      };
      emit();
      return;
    }

    if (res.status === 503 && json && !json.ok && json.code === "SUPABASE_NOT_CONFIGURED") {
      state = loadLocal();
      emit();
      return;
    }

    const errMsg = json && !json.ok ? json.error : `Database connection returned HTTP ${res.status}.`;
    state = loadLocal(errMsg);
    emit();
  } catch (err) {
    state = loadLocal(err instanceof Error ? err.message : "Could not reach backend API.");
    emit();
  }
}

function ensure(): DemoState {
  if (typeof window === "undefined") return SERVER_STATE;
  if (!state) {
    state = { ...SERVER_STATE };
  }
  attachGlobalSyncListeners();
  if (!hydrationPromise) {
    hydrationPromise = hydrateFromServer();
  }
  return state;
}

export const demoStore = {
  getSnapshot(): DemoState {
    return ensure();
  },
  getServerSnapshot(): DemoState {
    return SERVER_STATE;
  },
  isRemote(): boolean {
    return ensure().backend === "supabase";
  },
  async readyPromise(): Promise<DemoState> {
    ensure();
    if (hydrationPromise) await hydrationPromise;
    return ensure();
  },
  subscribe(listener: Listener) {
    attachGlobalSyncListeners();
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  onRemoteNotifications(listener: RemoteNotificationListener) {
    remoteNotificationListeners.add(listener);
    return () => {
      remoteNotificationListeners.delete(listener);
    };
  },
  update(updater: (current: DemoState) => DemoState, options: { broadcast?: boolean } = {}) {
    const current = ensure();
    const next = updater(current);
    mutationEpoch += 1;
    state = next.backend === "demo" ? persistLocal(next) : next;
    emit();
    const shouldBroadcast = options.broadcast ?? next.backend === "demo";
    if (shouldBroadcast) broadcastSync("local_update");
  },
  replaceDonation(updated: Donation, options: { broadcast?: boolean } = {}) {
    const current = ensure();
    const exists = current.donations.some((d) => d.id === updated.id);
    const donations = exists
      ? current.donations.map((d) => (d.id === updated.id ? updated : d))
      : [updated, ...current.donations];
    if (options.broadcast !== false) mutationEpoch += 1;
    state = { ...current, donations };
    emit();
    if (options.broadcast !== false) broadcastSync("donation_updated");
  },
  addNgo(ngo: NGO, options: { broadcast?: boolean } = {}) {
    const current = ensure();
    const ngos = [...current.ngos.filter((n) => n.id !== ngo.id), ngo].sort((a, b) => a.name.localeCompare(b.name));
    if (options.broadcast !== false) mutationEpoch += 1;
    state = { ...current, ngos };
    emit();
    if (options.broadcast !== false) broadcastSync("ngo_added");
  },
  setServerSnapshot(
    data: {
      donations?: Donation[];
      ngos?: NGO[];
      profile?: DemoProfile;
      preferences?: Preferences;
      readNotificationIds?: string[];
      revision?: string;
    },
    options: { broadcast?: boolean; markMutated?: boolean } = {},
  ) {
    const current = ensure();
    const { revision, ...snapshot } = data;
    if (revision) serverRevision = revision;
    if (options.markMutated ?? options.broadcast) mutationEpoch += 1;
    state = {
      ...current,
      ready: true,
      backend: "supabase",
      backendError: undefined,
      ...snapshot,
      lastSyncedAt: Date.now(),
    };
    emit();
    if (options.broadcast) broadcastSync("snapshot_updated");
  },
  async syncWithServer(
    options: { force?: boolean; notifyRemote?: boolean; showIndicator?: boolean } = {},
  ): Promise<{ changed: boolean }> {
    if (typeof window === "undefined") return { changed: false };
    await this.readyPromise();
    if (state?.backend !== "supabase") return { changed: false };

    if (inFlightSync) {
      if (options.force) queuedForceSync = true;
      return inFlightSync;
    }

    const run = async (): Promise<{ changed: boolean }> => {
      const startEpoch = mutationEpoch;
      if (options.showIndicator && state) {
        state = { ...state, liveSyncing: true };
        emit();
      }
      try {
        if (!options.force && serverRevision !== null) {
          const revRes = await fetch("/api/state/version", { cache: "no-store" });
          if (!revRes.ok) return { changed: false };
          const revJson = (await revRes.json().catch(() => null)) as { ok: true; data: { revision: string } } | null;
          if (!revJson?.ok) return { changed: false };
          if (mutationEpoch !== startEpoch) return { changed: false };
          if (revJson.data.revision === serverRevision) {
            return { changed: false };
          }
        }

        const res = await fetch("/api/state", { cache: "no-store" });
        const json = (await res.json().catch(() => null)) as ServerStateResponse | null;
        if (!res.ok || !json?.ok) return { changed: false };
        if (mutationEpoch !== startEpoch) return { changed: false };

        const prevState = state!;
        if (json.data.revision && json.data.revision === serverRevision && prevState.ready) {
          state = { ...prevState, lastSyncedAt: Date.now(), liveSyncing: false };
          emit();
          return { changed: false };
        }
        serverRevision = json.data.revision ?? null;
        const nextState: DemoState = {
          ...prevState,
          ready: true,
          backend: "supabase",
          backendError: undefined,
          donations: json.data.donations,
          ngos: json.data.ngos,
          profile: json.data.profile,
          preferences: json.data.preferences,
          readNotificationIds: json.data.readNotificationIds,
          lastSyncedAt: Date.now(),
          liveSyncing: false,
        };
        state = nextState;

        if (options.notifyRemote && prevState.ready) {
          notifyRemoteListeners(prevState, nextState);
        }
        emit();
        return { changed: true };
      } catch {
        return { changed: false };
      } finally {
        if (options.showIndicator && state?.liveSyncing) {
          state = { ...state, liveSyncing: false };
          emit();
        }
        inFlightSync = null;
        if (queuedForceSync) {
          queuedForceSync = false;
          void demoStore.syncWithServer({ force: true, notifyRemote: options.notifyRemote });
        }
      }
    };

    inFlightSync = run();
    return inFlightSync;
  },
  async refreshFromServer() {
    hydrationPromise = hydrateFromServer();
    await hydrationPromise;
  },
  reset() {
    mutationEpoch += 1;
    state = persistLocal(seedLocalState());
    emit();
    broadcastSync("demo_reset");
  },
};
