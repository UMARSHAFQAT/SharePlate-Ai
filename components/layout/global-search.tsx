"use client";

import { AnimatePresence, motion } from "motion/react";
import { Building2, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ListingStatusBadge } from "@/components/ui/badge";
import { listingStatus } from "@/lib/inventory";
import { CategoryIcon } from "@/components/ui/food-art";
import { Kbd } from "@/components/ui/primitives";
import { useDemoState } from "@/lib/hooks";
import { cn } from "@/lib/utils";

interface Result {
  id: string;
  href: string;
  title: string;
  subtitle: string;
  kind: "donation" | "ngo";
  node: React.ReactNode;
  trailing?: React.ReactNode;
}

export function GlobalSearch({ className }: { className?: string }) {
  const { donations, ngos } = useDemoState();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    const onPointer = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, []);

  const results = useMemo<Result[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const donationResults: Result[] = donations
      .filter((d) => [d.title, d.donor.name, d.pickup.area, d.id].some((v) => v.toLowerCase().includes(q)))
      .slice(0, 5)
      .map((d) => ({
        id: d.id,
        href: `/dashboard/donations/${d.id}`,
        title: d.title,
        subtitle: `${d.donor.name} · ${d.pickup.area}`,
        kind: "donation",
        node: <CategoryIcon category={d.category} className="size-4" />,
        trailing: <ListingStatusBadge status={listingStatus(d)} />,
      }));
    const ngoResults: Result[] = ngos
      .filter((n) => [n.name, n.area, n.mission].some((v) => v.toLowerCase().includes(q)))
      .slice(0, 3)
      .map((n) => ({
        id: n.id,
        href: `/dashboard/ngos?focus=${n.id}`,
        title: n.name,
        subtitle: `NGO · ${n.area}`,
        kind: "ngo",
        node: <Building2 className="size-4" aria-hidden />,
      }));
    return [...donationResults, ...ngoResults];
  }, [query, donations, ngos]);

  const go = (r: Result) => {
    setOpen(false);
    setQuery("");
    inputRef.current?.blur();
    router.push(r.href);
  };

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <label htmlFor="global-search" className="sr-only">
        Search donations and organizations
      </label>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" aria-hidden />
      <input
        ref={inputRef}
        id="global-search"
        type="search"
        role="combobox"
        aria-expanded={open && query.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        autoComplete="off"
        placeholder="Search donations, donors, NGOs…"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((i) => Math.min(i + 1, results.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => Math.max(i - 1, 0));
          } else if (e.key === "Enter" && results[active]) {
            e.preventDefault();
            go(results[active]);
          } else if (e.key === "Escape") {
            setOpen(false);
            inputRef.current?.blur();
          }
        }}
        className="h-10 w-full rounded-lg border border-line bg-white pl-9 pr-10 text-sm shadow-[0_1px_0_rgb(23_35_31/0.03)] transition placeholder:text-subtle hover:border-line-strong focus:border-emerald focus:outline-none focus:ring-4 focus:ring-emerald/12 [&::-webkit-search-cancel-button]:hidden"
      />
      <span className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 md:block">
        <Kbd>/</Kbd>
      </span>
      <AnimatePresence>
        {open && query.trim() && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4, transition: { duration: 0.1 } }}
            className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-line bg-white shadow-pop"
          >
            {results.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-muted">No matches for &ldquo;{query}&rdquo;</p>
            ) : (
              <ul id={listId} role="listbox" aria-label="Search results" className="max-h-80 overflow-y-auto p-1.5">
                {results.map((r, i) => (
                  <li
                    key={`${r.kind}-${r.id}`}
                    role="option"
                    aria-selected={i === active}
                    onMouseEnter={() => setActive(i)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      go(r);
                    }}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2",
                      i === active && "bg-sand",
                    )}
                  >
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-line bg-white text-forest">{r.node}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{r.title}</span>
                      <span className="block truncate text-xs text-muted">{r.subtitle}</span>
                    </span>
                    {r.trailing}
                  </li>
                ))}
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
