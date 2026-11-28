"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { demoStore, type DemoState } from "./services/demo-store";

/** Subscribes to the demo store. `ready` is false during SSR / first paint. */
export function useDemoState(): DemoState {
  return useSyncExternalStore(demoStore.subscribe, demoStore.getSnapshot, demoStore.getServerSnapshot);
}

export function useDonation(id: string) {
  const state = useDemoState();
  return { ready: state.ready, donation: state.donations.find((d) => d.id === id) ?? null, state };
}

export function usePreferences() {
  return useDemoState().preferences;
}

/** A clock that re-renders every `intervalMs` so relative times stay fresh. */
export function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return now;
}
