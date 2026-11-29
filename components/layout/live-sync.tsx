"use client";

import { RefreshCw } from "lucide-react";
import { useEffect, useRef } from "react";
import { useToast } from "@/components/ui/toast";
import { useDemoState, useNow } from "@/lib/hooks";
import { demoStore } from "@/lib/services/demo-store";
import { cn, formatRelative } from "@/lib/utils";

const LIVE_POLL_INTERVAL_MS = 4_000;
const WAKE_THROTTLE_MS = 1_000;

/**
 * Keeps the active dashboard synced across browser tabs (`BroadcastChannel`)
 * and separate devices (version-gated 4s polling + focus/visibility wakeups),
 * and surfaces live toast alerts when remote offers or responses arrive.
 */
export function LiveSyncBridge() {
  const { backend } = useDemoState();
  const toast = useToast();
  const lastAttemptRef = useRef(0);

  useEffect(() => {
    return demoStore.onRemoteNotifications((items) => {
      for (const n of items.slice(0, 2)) {
        toast({
          title: n.title,
          description: n.body,
          variant: n.type === "declined" || n.type === "cancelled" ? "info" : "success",
          action: { label: "View", href: n.href },
        });
      }
    });
  }, [toast]);

  useEffect(() => {
    if (backend !== "supabase") return;

    lastAttemptRef.current = Date.now();

    const wakeSync = () => {
      if (document.visibilityState !== "visible" || navigator.onLine === false) return;
      const now = Date.now();
      if (now - lastAttemptRef.current < WAKE_THROTTLE_MS) return;
      lastAttemptRef.current = now;
      void demoStore.syncWithServer({ notifyRemote: true });
    };

    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible" || navigator.onLine === false) return;
      lastAttemptRef.current = Date.now();
      void demoStore.syncWithServer({ notifyRemote: true });
    }, LIVE_POLL_INTERVAL_MS);

    document.addEventListener("visibilitychange", wakeSync);
    window.addEventListener("focus", wakeSync);
    window.addEventListener("online", wakeSync);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", wakeSync);
      window.removeEventListener("focus", wakeSync);
      window.removeEventListener("online", wakeSync);
    };
  }, [backend]);

  return null;
}

export function LiveSyncBadge() {
  const { backend, lastSyncedAt, liveSyncing } = useDemoState();
  const now = useNow(15_000);

  if (backend !== "supabase") return null;

  const lastLabel = lastSyncedAt ? formatRelative(new Date(lastSyncedAt).toISOString(), now) : "just now";

  return (
    <button
      type="button"
      onClick={() => void demoStore.syncWithServer({ force: true, notifyRemote: true, showIndicator: true })}
      title={`Live in-web sync active (cross-tab instant · checks every 4s). Last synced ${lastLabel}. Click to refresh now.`}
      aria-label={`Supabase live sync active, last synced ${lastLabel}. Click to sync now.`}
      className="hidden items-center gap-1.5 rounded-full bg-mint px-2.5 py-1 text-[11px] font-bold text-emerald-dark transition hover:bg-emerald/15 md:inline-flex"
    >
      <span className="relative flex size-2" aria-hidden>
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald opacity-70" />
        <span className="relative inline-flex size-2 rounded-full bg-emerald" />
      </span>
      <span>Live</span>
      <RefreshCw className={cn("size-3 opacity-80", liveSyncing && "animate-spin")} aria-hidden />
    </button>
  );
}
