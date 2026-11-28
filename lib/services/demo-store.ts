/**
 * In-browser demo store.
 *
 * Holds the demo dataset in memory, persists it to localStorage and notifies
 * React subscribers. It is the ONLY module that knows data lives locally —
 * the service functions in this folder wrap it with async contracts that can
 * later be pointed at real API routes.
 */
import { z } from "zod";
import { STATE_VERSION, STORAGE_KEY } from "../constants";
import { DEFAULT_PREFERENCES, DEMO_PROFILE, SEED_NGOS, buildSeedDonations } from "../mock-data";
import type { DemoProfile, Donation, NGO, Preferences } from "../types";

export interface DemoState {
  ready: boolean;
  version: number;
  seededAt: number;
  donations: Donation[];
  ngos: NGO[];
  profile: DemoProfile;
  preferences: Preferences;
  readNotificationIds: string[];
}

type Listener = () => void;

const SERVER_STATE: DemoState = {
  ready: false,
  version: STATE_VERSION,
  seededAt: 0,
  donations: [],
  ngos: [],
  profile: DEMO_PROFILE,
  preferences: DEFAULT_PREFERENCES,
  readNotificationIds: [],
};

/** Shallow structural validation of persisted data; anything invalid is discarded. */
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

function seedState(now = Date.now()): DemoState {
  return {
    ready: true,
    version: STATE_VERSION,
    seededAt: now,
    donations: buildSeedDonations(now),
    ngos: structuredClone(SEED_NGOS),
    profile: structuredClone(DEMO_PROFILE),
    preferences: structuredClone(DEFAULT_PREFERENCES),
    readNotificationIds: [],
  };
}

const shift = (iso: string | undefined, delta: number) =>
  iso ? new Date(new Date(iso).getTime() + delta).toISOString() : iso;

/**
 * When a persisted demo is older than a few hours, move every timestamp
 * forward so urgent donations stay urgent instead of silently expiring.
 */
function rebase(state: DemoState, now: number): DemoState {
  const delta = now - state.seededAt;
  if (delta < 6 * 36e5) return state;
  return {
    ...state,
    seededAt: now,
    donations: state.donations.map((d) => ({
      ...d,
      createdAt: shift(d.createdAt, delta)!,
      expiresAt: shift(d.expiresAt, delta)!,
      preparedAt: shift(d.preparedAt, delta),
      cancelledAt: shift(d.cancelledAt, delta),
      safetyDeclaredAt: shift(d.safetyDeclaredAt, delta),
      pricing: d.pricing ? { ...d.pricing, pickupDeadline: shift(d.pricing.pickupDeadline, delta)! } : undefined,
      reservations: d.reservations.map((r) => ({ ...r, createdAt: shift(r.createdAt, delta)!, updatedAt: shift(r.updatedAt, delta)! })),
      claims: d.claims.map((c) => ({ ...c, createdAt: shift(c.createdAt, delta)!, updatedAt: shift(c.updatedAt, delta)! })),
      history: d.history.map((h) => ({ ...h, at: shift(h.at, delta)! })),
    })),
  };
}

function load(): DemoState {
  if (typeof window === "undefined") return SERVER_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return persist(seedState());
    const parsed = persistedSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return persist(seedState());
    const restored = {
      ...(parsed.data as unknown as Omit<DemoState, "ready">),
      preferences: {
        notifications: { ...DEFAULT_PREFERENCES.notifications, ...parsed.data.preferences.notifications },
        display: { ...DEFAULT_PREFERENCES.display, ...parsed.data.preferences.display },
        business: { ...DEFAULT_PREFERENCES.business, ...parsed.data.preferences.business },
      },
      ready: true,
    } as DemoState;
    return rebase(restored, Date.now());
  } catch {
    return seedState();
  }
}

function persist(next: DemoState): DemoState {
  if (typeof window === "undefined") return next;
  try {
    const { ready: _ready, ...rest } = next;
    void _ready;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(rest));
  } catch {
    // Storage full or unavailable (e.g. private mode). The demo keeps working in memory.
  }
  return next;
}

let state: DemoState | null = null;
const listeners = new Set<Listener>();

function ensure(): DemoState {
  if (!state) state = load();
  return state;
}

export const demoStore = {
  getSnapshot(): DemoState {
    return ensure();
  },
  getServerSnapshot(): DemoState {
    return SERVER_STATE;
  },
  subscribe(listener: Listener) {
    listeners.add(listener);
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) {
        state = load();
        listener();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  },
  update(updater: (current: DemoState) => DemoState) {
    state = persist(updater(ensure()));
    listeners.forEach((l) => l());
  },
  reset() {
    state = persist(seedState());
    listeners.forEach((l) => l());
  },
};
