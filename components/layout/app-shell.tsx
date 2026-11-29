"use client";

import { AnimatePresence, motion } from "motion/react";
import { FlaskConical, Menu, TriangleAlert, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LogoMark } from "@/components/ui/logo";
import { useDemoState } from "@/lib/hooks";
import { GlobalSearch } from "./global-search";
import { LiveSyncBadge, LiveSyncBridge } from "./live-sync";
import { pageTitle } from "./nav-config";
import { SidebarContent } from "./sidebar";
import { NotificationsMenu, ProfileMenu } from "./topbar-menus";
import { ViewerProvider } from "./viewer-context";
import type { Viewer } from "@/lib/auth";

export function AppShell({ children, viewer }: { children: React.ReactNode; viewer: Viewer }) {
  const pathname = usePathname();
  const [drawer, setDrawer] = useState(false);
  const { backend, backendError } = useDemoState();

  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [drawer]);

  return (
    <ViewerProvider viewer={viewer}>
    <div className="min-h-dvh overflow-x-clip bg-ivory">
      <LiveSyncBridge />
      <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:shadow-pop">
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 bg-forest lg:block print:hidden">
        <SidebarContent />
      </aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {drawer && (
          <div className="fixed inset-0 z-[80] lg:hidden">
            <motion.div
              className="absolute inset-0 bg-forest-900/40"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawer(false)}
              aria-hidden
            />
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="Navigation"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 420, damping: 40 }}
              className="absolute inset-y-0 left-0 w-[min(84vw,300px)] bg-forest shadow-pop"
            >
              <button
                type="button"
                onClick={() => setDrawer(false)}
                className="absolute right-3 top-3 z-10 rounded-full p-2 text-white/70 hover:bg-white/10 hover:text-white"
                aria-label="Close navigation"
              >
                <X className="size-5" aria-hidden />
              </button>
              <SidebarContent onNavigate={() => setDrawer(false)} />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <div className="lg:pl-64 print:pl-0">
        <header className="sticky top-0 z-30 border-b border-line bg-ivory/85 backdrop-blur-xl print:hidden">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => setDrawer(true)}
              className="-ml-1 grid size-10 place-items-center rounded-full text-ink hover:bg-sand lg:hidden"
              aria-label="Open navigation"
              aria-expanded={drawer}
            >
              <Menu className="size-5" aria-hidden />
            </button>
            <Link href="/" aria-label="SharePlate AI home" className="rounded-xl sm:hidden">
              <LogoMark className="size-8" />
            </Link>
            <div className="hidden min-w-0 md:block">
              <p className="truncate font-display text-[15px] font-bold">{pageTitle(pathname)}</p>
            </div>
            {backend === "supabase" ? (
              <LiveSyncBadge />
            ) : backend === "demo" ? (
              <span className="hidden items-center gap-1 rounded-full bg-coral-soft px-2.5 py-1 text-[11px] font-bold text-coral-dark md:inline-flex">
                <FlaskConical className="size-3" aria-hidden /> Demo mode
              </span>
            ) : null}
            <div className="ml-auto flex flex-1 items-center justify-end gap-2 sm:gap-3">
              {(viewer.role === "business" || viewer.role === "admin") && <GlobalSearch className="w-full max-w-xs xl:max-w-sm" />}
              <NotificationsMenu />
              <ProfileMenu />
            </div>
          </div>
        </header>
        <motion.main
          id="content"
          key={pathname}
          initial={{ opacity: 0, y: 18, scale: 0.995 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="mx-auto w-full max-w-[1400px] px-4 pb-16 pt-6 sm:px-6 sm:pt-8 lg:px-8 print:px-0 print:py-0"
        >
          {backendError && (
            <div className="mb-6 flex items-start gap-3 rounded-xl border border-warning/40 bg-warning-soft/75 px-4 py-3 text-[13px] text-warning-ink">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              <div>
                <p className="font-semibold">Supabase connection fell back to browser demo mode</p>
                <p className="mt-0.5">{backendError}</p>
              </div>
            </div>
          )}
          {children}
        </motion.main>
      </div>
    </div>
    </ViewerProvider>
  );
}
