"use client";

import { AnimatePresence, motion, useScroll, useSpring } from "motion/react";
import { ArrowRight, Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { cn } from "@/lib/utils";

export const MARKETING_NAV = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#businesses", label: "For businesses" },
  { href: "/dashboard/marketplace", label: "Shop deals" },
  { href: "/#ngos", label: "For NGOs" },
  { href: "/#impact", label: "Impact" },
];

export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 30, mass: 0.3 });

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onResize = () => window.innerWidth >= 1280 && setOpen(false);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  return (
    <header className={cn("sticky top-0 z-50 bg-forest text-white transition-shadow duration-300", (scrolled || open) && "shadow-[0_8px_24px_-12px_rgb(0_0_0/0.45)]")}>
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-6 px-5 sm:px-8">
        <Logo tone="light" />
        <nav aria-label="Main" className="hidden xl:block">
          <ul className="flex items-center gap-1">
            {MARKETING_NAV.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="whitespace-nowrap rounded-full px-4 py-2 text-[15px] font-semibold text-white/85 transition hover:bg-white/10 hover:text-white">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="hidden items-center gap-2 xl:flex">
          <Link href="/signin" className="whitespace-nowrap rounded-full px-4 py-2 text-[15px] font-semibold text-white/85 transition hover:text-white">
            Sign in
          </Link>
          <ButtonLink href="/dashboard" variant="lime">
            Get started <ArrowRight aria-hidden />
          </ButtonLink>
        </div>
        <button
          type="button"
          className="-mr-2 rounded-full p-2.5 text-white transition hover:bg-white/10 xl:hidden"
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
        </button>
      </div>
      <motion.div style={{ scaleX: progress }} className="absolute inset-x-0 bottom-0 h-1 origin-left bg-gradient-to-r from-tangerine via-coral to-lime" aria-hidden />
      <AnimatePresence>
        {open && (
          <motion.nav
            id="mobile-nav"
            aria-label="Mobile"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
            className="overflow-hidden border-t border-white/10 xl:hidden"
          >
            <ul className="space-y-1 px-5 pb-2 pt-3">
              {MARKETING_NAV.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className="flex items-center justify-between rounded-2xl px-4 py-3 text-base font-semibold text-white transition hover:bg-white/10"
                  >
                    {item.label}
                    <ArrowRight className="size-4 text-lime" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
            <div className="grid grid-cols-2 gap-2 px-5 py-4">
              <ButtonLink href="/signin" variant="outline-light" onClick={() => setOpen(false)}>
                Sign in
              </ButtonLink>
              <ButtonLink href="/dashboard" variant="lime" onClick={() => setOpen(false)}>
                Get started
              </ButtonLink>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
