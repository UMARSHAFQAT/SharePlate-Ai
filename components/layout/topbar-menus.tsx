"use client";

import { AlertTriangle, Bell, BellOff, CheckCheck, ChevronDown, Home, LogOut, RotateCcw, Settings, BarChart3 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ResetDemoDialog } from "@/components/dashboard/reset-demo-dialog";
import { ACTIVITY_ICON } from "@/components/ui/badge";
import { Popover } from "@/components/ui/popover";
import { useToast } from "@/components/ui/toast";
import { ROLE_LABEL } from "@/lib/auth";
import { useViewer } from "./viewer-context";
import { useDemoState, useNow } from "@/lib/hooks";
import { deriveNotifications } from "@/lib/notifications";
import { markNotificationsRead } from "@/lib/services/profile";
import { cn, formatRelative, initials } from "@/lib/utils";

export function NotificationsMenu() {
  const state = useDemoState();
  const viewer = useViewer();
  const now = useNow();
  const items = useMemo(
    () =>
      state.ready
        ? deriveNotifications(state.donations, state.preferences, now, viewer ? { role: viewer.role, ngoId: viewer.ngoId } : undefined)
        : [],
    [state.ready, state.donations, state.preferences, now, viewer],
  );
  const read = new Set(state.readNotificationIds);
  const unread = items.filter((n) => !read.has(n.id));

  return (
    <Popover
      label="Notifications"
      className="w-[min(92vw,380px)]"
      trigger={({ toggle, ...aria }) => (
        <button
          type="button"
          onClick={toggle}
          {...aria}
          aria-label={`Notifications${unread.length ? `, ${unread.length} unread` : ""}`}
          className="relative grid size-10 place-items-center rounded-lg border border-line bg-white text-ink/80 transition hover:border-line-strong hover:text-ink"
        >
          <Bell className="size-[18px]" aria-hidden />
          {unread.length > 0 && (
            <span className="absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-danger px-1 text-[10px] font-bold text-white ring-2 ring-ivory tabular">
              {unread.length}
            </span>
          )}
        </button>
      )}
    >
      {(close) => (
        <div>
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <div>
              <p className="text-sm font-bold">Notifications</p>
              <p className="text-xs text-muted">
                {state.backend === "supabase" ? "Live updates from database" : "Generated from demo activity"}
              </p>
            </div>
            <button
              type="button"
              disabled={!unread.length}
              onClick={() => markNotificationsRead(items.map((n) => n.id))}
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold text-emerald transition hover:bg-sand disabled:text-subtle disabled:hover:bg-transparent"
            >
              <CheckCheck className="size-3.5" aria-hidden /> Mark all read
            </button>
          </div>
          {items.length === 0 ? (
            <div className="flex flex-col items-center px-6 py-10 text-center">
              <BellOff className="size-5 text-subtle" aria-hidden />
              <p className="mt-2 text-sm font-semibold">You&apos;re all caught up</p>
              <p className="mt-1 text-xs text-muted">New reservations, NGO responses and urgent listings appear here.</p>
            </div>
          ) : (
            <ul className="scrollbar-thin max-h-[360px] overflow-y-auto p-1.5">
              {items.map((n) => {
                const Icon = n.kind === "urgent" ? AlertTriangle : n.type ? ACTIVITY_ICON[n.type] : Bell;
                const isUnread = !read.has(n.id);
                return (
                  <li key={n.id}>
                    <Link
                      href={n.href}
                      onClick={() => {
                        markNotificationsRead([n.id]);
                        close();
                      }}
                      className="flex gap-3 rounded-lg px-2.5 py-2.5 transition hover:bg-sand"
                    >
                      <span
                        className={cn(
                          "mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg",
                          n.kind === "urgent" ? "bg-warning-soft text-warning-ink" : "bg-sand text-forest",
                        )}
                      >
                        <Icon className="size-4" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={cn("block text-[13px] leading-snug", isUnread ? "font-semibold text-ink" : "text-ink/75")}>
                          {n.title}
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-muted">{n.body}</span>
                        <span className="mt-1 block text-[11px] text-subtle">{formatRelative(n.at, now)}</span>
                      </span>
                      {isUnread && <span className="mt-2 size-2 shrink-0 rounded-full bg-emerald" aria-label="Unread" />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </Popover>
  );
}

export function ProfileMenu() {
  const { profile } = useDemoState();
  const viewer = useViewer();
  const toast = useToast();
  const [resetOpen, setResetOpen] = useState(false);
  const name = viewer?.name ?? profile.name;
  const orgName = viewer?.organizationName ?? viewer?.ngoName ?? (viewer ? ROLE_LABEL[viewer.role] : profile.organization.name);

  const signOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    toast({ title: "Signed out", description: "See you soon.", variant: "info" });
    // Full reload clears all in-memory account data.
    window.location.href = "/signin";
  };

  const item = "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-ink/85 transition hover:bg-sand hover:text-ink focus:bg-sand focus:outline-none [&_svg]:size-4 [&_svg]:text-subtle";

  return (
    <>
      <Popover
        role="menu"
        label="Account"
        className="w-64 p-1.5"
        trigger={({ toggle, ...aria }) => (
          <button
            type="button"
            onClick={toggle}
            {...aria}
            aria-label="Open account menu"
            className="flex h-10 items-center gap-2 rounded-lg pl-1 pr-2 transition hover:bg-white"
          >
            <span className="grid size-8 place-items-center rounded-full bg-forest text-xs font-bold text-lime">{initials(name)}</span>
            <span className="hidden text-left leading-tight xl:block">
              <span className="block text-[13px] font-semibold">{name}</span>
              <span className="block text-[11px] text-muted">{orgName}</span>
            </span>
            <ChevronDown className="hidden size-4 text-subtle xl:block" aria-hidden />
          </button>
        )}
      >
        {(close) => (
          <>
            <div className="px-2.5 pb-2.5 pt-2">
              <p className="text-sm font-semibold">{name}</p>
              <p className="truncate text-xs text-muted">{viewer?.email ?? profile.email}</p>
              <p className="mt-2 inline-flex rounded-full bg-lime-soft px-2 py-0.5 text-[11px] font-bold text-forest">
                {viewer ? ROLE_LABEL[viewer.role] : "Account"}
                {orgName && viewer?.role !== "customer" && viewer?.role !== "admin" ? ` · ${orgName}` : ""}
              </p>
            </div>
            <div className="my-1 h-px bg-line" />
            {(!viewer || viewer.role === "business") && (
              <>
                <Link role="menuitem" href="/dashboard/settings" className={item} onClick={close}>
                  <Settings aria-hidden /> Profile & settings
                </Link>
                <Link role="menuitem" href="/dashboard/impact" className={item} onClick={close}>
                  <BarChart3 aria-hidden /> Impact report
                </Link>
              </>
            )}
            <Link role="menuitem" href="/" className={item} onClick={close}>
              <Home aria-hidden /> Back to website
            </Link>
            {viewer?.role === "admin" && (
              <button
                role="menuitem"
                type="button"
                className={item}
                onClick={() => {
                  close();
                  setResetOpen(true);
                }}
              >
                <RotateCcw aria-hidden /> Reset sample data
              </button>
            )}
            <div className="my-1 h-px bg-line" />
            <button
              role="menuitem"
              type="button"
              className={item}
              onClick={() => {
                close();
                void signOut();
              }}
            >
              <LogOut aria-hidden /> Sign out
            </button>
          </>
        )}
      </Popover>
      <ResetDemoDialog open={resetOpen} onClose={() => setResetOpen(false)} />
    </>
  );
}
