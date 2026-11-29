"use client";

import { Building2, Clock, Info, MapPin, Navigation, Phone, Plus, Mail, Search, Snowflake, Truck, Users, X } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/dashboard/page-header";
import { useViewer } from "@/components/layout/viewer-context";
import { ClaimBadge, DemoBadge, VerificationBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/field";
import { EmptyState, Panel, ProgressBar, Tooltip } from "@/components/ui/primitives";
import { CATEGORY_META, FOOD_CATEGORIES, NGO_TYPE_LABEL } from "@/lib/constants";
import { useDemoState } from "@/lib/hooks";
import { activeLoadByNgo } from "@/lib/services/ngos";
import type { FoodCategory, NGO, VerificationStatus } from "@/lib/types";
import { cn, distanceKm, formatDate, formatNumber } from "@/lib/utils";
import { AddNgoDialog } from "./add-ngo-dialog";

type SortKey = "capacity" | "distance" | "name" | "response";

export function NgoDirectory() {
  const { ready, backend, ngos, donations, profile } = useDemoState();
  const viewer = useViewer();
  const canAdd = !viewer || viewer.role === "admin";
  const params = useSearchParams();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<FoodCategory | "all">("all");
  const [verification, setVerification] = useState<VerificationStatus | "all">("all");
  const [sort, setSort] = useState<SortKey>("capacity");
  const [addOpen, setAddOpen] = useState(false);
  const focusId = params.get("focus");

  const load = useMemo(() => activeLoadByNgo(donations), [donations]);
  const enriched = useMemo(
    () =>
      ngos.map((ngo) => {
        const used = ngo.committedMeals + (load[ngo.id] ?? 0);
        return {
          ngo,
          remaining: Math.max(0, ngo.dailyCapacityMeals - used),
          utilization: Math.min(1, used / ngo.dailyCapacityMeals),
          km: distanceKm(profile.organization, ngo),
        };
      }),
    [ngos, load, profile.organization],
  );

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enriched
      .filter(({ ngo }) => {
        if (q && ![ngo.name, ngo.area, ngo.mission, NGO_TYPE_LABEL[ngo.type]].some((v) => v.toLowerCase().includes(q))) return false;
        if (category !== "all" && !ngo.acceptedCategories.includes(category)) return false;
        if (verification !== "all" && ngo.verification.status !== verification) return false;
        return true;
      })
      .sort((a, b) => {
        if (sort === "capacity") return b.remaining - a.remaining;
        if (sort === "distance") return a.km - b.km;
        if (sort === "response") return a.ngo.responseMinutes - b.ngo.responseMinutes;
        return a.ngo.name.localeCompare(b.ngo.name);
      });
  }, [enriched, query, category, verification, sort]);

  const focused = enriched.find((e) => e.ngo.id === focusId);
  const setFocus = (id: string | null) => router.replace(id ? `/dashboard/ngos?focus=${id}` : "/dashboard/ngos", { scroll: false });
  const hasFilters = query || category !== "all" || verification !== "all";

  return (
    <>
      <PageHeader
        eyebrow={<DemoBadge label={backend === "supabase" ? "Supabase directory" : "Fictional organizations"} />}
        title="NGO Directory"
        description="Verified community organizations that can receive and distribute surplus food. New NGOs register themselves and are verified by the SharePlate team."
        actions={
          canAdd ? (
            <Button onClick={() => setAddOpen(true)} disabled={!ready}>
              <Plus aria-hidden /> Add NGO
            </Button>
          ) : undefined
        }
      />

      <div className="mb-6 flex gap-3 rounded-xl border border-warning/30 bg-warning-soft/60 px-4 py-3 text-[13px] text-warning-ink">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        <p>
          <span className="font-semibold">Simulated verification.</span> Every organization below is fictional. “Verified (demo)” reflects sample data only and
          is not a real-world check of registration, food safety or partnership.
        </p>
      </div>

      <div className="mb-5 flex flex-col gap-3 lg:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" aria-hidden />
          <Input
            type="search"
            aria-label="Search organizations"
            placeholder="Search by name, area or mission…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <div className="sm:w-44">
            <Select aria-label="Accepted category" value={category} onChange={(e) => setCategory(e.target.value as FoodCategory | "all")}>
              <option value="all">Any category</option>
              {FOOD_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  Accepts {CATEGORY_META[c].short.toLowerCase()}
                </option>
              ))}
            </Select>
          </div>
          <div className="sm:w-44">
            <Select aria-label="Verification status" value={verification} onChange={(e) => setVerification(e.target.value as VerificationStatus | "all")}>
              <option value="all">Any review status</option>
              <option value="verified">Verified (demo)</option>
              <option value="pending">Review pending</option>
              <option value="unverified">Not reviewed</option>
            </Select>
          </div>
          <div className="col-span-2 sm:w-48">
            <Select aria-label="Sort organizations" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
              <option value="capacity">Sort: Most capacity</option>
              <option value="distance">Sort: Nearest to you</option>
              <option value="response">Sort: Fastest response</option>
              <option value="name">Sort: Name A–Z</option>
            </Select>
          </div>
        </div>
      </div>

      <p className="mb-4 text-sm text-muted" aria-live="polite">
        {ready ? (
          <>
            <span className="font-semibold text-ink">{list.length}</span> of {ngos.length} organizations
          </>
        ) : (
          "Loading organizations…"
        )}
      </p>

      {!ready ? (
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton h-72 rounded-2xl" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <Panel>
          <EmptyState
            icon={<Building2 aria-hidden />}
            title="No organizations match"
            description="Try a broader search or remove a filter."
            action={
              hasFilters ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setQuery("");
                    setCategory("all");
                    setVerification("all");
                  }}
                >
                  <X aria-hidden /> Clear filters
                </Button>
              ) : undefined
            }
          />
        </Panel>
      ) : (
        <div className="stagger grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {list.map((item) => (
            <NgoCard key={item.ngo.id} {...item} highlight={category} onOpen={() => setFocus(item.ngo.id)} />
          ))}
        </div>
      )}

      {focused && (
        <NgoDialog
          {...focused}
          open
          onClose={() => setFocus(null)}
          assigned={donations
            .flatMap((d) => d.claims.filter((c) => c.ngoId === focused.ngo.id).map((claim) => ({ donation: d, claim })))
            .sort((a, b) => b.claim.updatedAt.localeCompare(a.claim.updatedAt))}
        />
      )}
      <AddNgoDialog open={addOpen} onClose={() => setAddOpen(false)} onCreated={(ngo) => setFocus(ngo.id)} />
    </>
  );
}

function NgoCard({
  ngo,
  remaining,
  utilization,
  km,
  highlight,
  onOpen,
}: {
  ngo: NGO;
  remaining: number;
  utilization: number;
  km: number;
  highlight: FoodCategory | "all";
  onOpen: () => void;
}) {
  return (
    <article className="flex flex-col rounded-2xl border border-line bg-white p-5 shadow-soft transition hover:shadow-lift">
      <div className="flex items-start gap-3.5">
        <span className="grid size-12 shrink-0 place-items-center rounded-xl font-display text-sm font-extrabold text-white" style={{ backgroundColor: ngo.accent }} aria-hidden>
          {ngo.initials}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-bold leading-snug">{ngo.name}</h2>
          <p className="mt-0.5 flex items-center gap-1 text-[13px] text-muted">
            {NGO_TYPE_LABEL[ngo.type]} · <MapPin className="size-3" aria-hidden /> {ngo.area}
          </p>
        </div>
      </div>
      <div className="mt-3">
        <VerificationBadge status={ngo.verification.status} />
      </div>
      <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-ink/75">{ngo.mission}</p>
      <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Accepted food categories">
        {ngo.acceptedCategories.map((c) => (
          <li
            key={c}
            className={cn(
              "rounded-md px-2 py-0.5 text-xs font-medium",
              highlight === c ? "bg-forest text-lime" : "bg-sand text-ink/75",
            )}
          >
            {CATEGORY_META[c].short}
          </li>
        ))}
      </ul>
      <div className="mt-5">
        <div className="flex items-baseline justify-between text-xs">
          <span className="font-medium text-muted">Capacity today</span>
          <span className="font-semibold text-ink tabular">
            {remaining} <span className="font-normal text-muted">of {ngo.dailyCapacityMeals} meals free</span>
          </span>
        </div>
        <ProgressBar value={utilization} className="mt-2" tone={utilization > 0.9 ? "danger" : utilization > 0.7 ? "warning" : "forest"} />
      </div>
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted">
        <span className="inline-flex items-center gap-1">
          <Navigation className="size-3.5" aria-hidden /> {km.toFixed(1)} km
        </span>
        <span className="inline-flex items-center gap-1">
          <Clock className="size-3.5" aria-hidden /> ~{ngo.responseMinutes} min response
        </span>
        {ngo.coldStorage && (
          <Tooltip content="Has refrigerated storage for chilled or frozen food">
            <span tabIndex={0} className="inline-flex items-center gap-1">
              <Snowflake className="size-3.5" aria-hidden /> Cold storage
            </span>
          </Tooltip>
        )}
        {ngo.hasVehicle && (
          <span className="inline-flex items-center gap-1">
            <Truck className="size-3.5" aria-hidden /> Own vehicle
          </span>
        )}
      </div>
      <div className="mt-5 flex gap-2 border-t border-line pt-4">
        <Button variant="secondary" size="sm" className="flex-1" onClick={onOpen}>
          View details
        </Button>
        <a
          href={`mailto:${ngo.contact.email}`}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[13px] font-semibold text-emerald transition hover:bg-lime-soft"
          aria-label={`Email ${ngo.name} (demo address)`}
        >
          <Mail className="size-3.5" aria-hidden /> Contact
        </a>
      </div>
    </article>
  );
}

function NgoDialog({
  ngo,
  remaining,
  km,
  open,
  onClose,
  assigned,
}: {
  ngo: NGO;
  remaining: number;
  km: number;
  open: boolean;
  onClose: () => void;
  assigned: { donation: import("@/lib/types").Donation; claim: import("@/lib/types").DonationClaim }[];
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      title={ngo.name}
      description={`${NGO_TYPE_LABEL[ngo.type]} · ${ngo.address}, ${ngo.area}`}
      icon={
        <span className="grid size-11 shrink-0 place-items-center rounded-xl font-display text-sm font-extrabold text-white" style={{ backgroundColor: ngo.accent }} aria-hidden>
          {ngo.initials}
        </span>
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          <a
            href={`tel:${ngo.contact.phone.replace(/[^\d+]/g, "")}`}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-forest px-4 text-sm font-semibold text-white hover:bg-forest-700"
          >
            <Phone className="size-4" aria-hidden /> Call {ngo.contact.name.split(" ")[0]}
          </a>
        </>
      }
    >
      <div className="space-y-6 pb-2">
        <p className="leading-relaxed text-ink/80">{ngo.mission}</p>
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-4">
          {[
            ["Free capacity", `${remaining} meals`],
            ["Distance", `${km.toFixed(1)} km`],
            ["Response", `~${ngo.responseMinutes} min`],
            ["People / week", formatNumber(ngo.peopleServedWeekly)],
          ].map(([k, v]) => (
            <div key={k} className="bg-white p-3">
              <dt className="text-xs text-muted">{k}</dt>
              <dd className="mt-1 text-sm font-semibold tabular">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <h3 className="text-sm font-bold">Contact</h3>
            <ul className="mt-2 space-y-1.5 text-sm text-ink/80">
              <li className="flex items-center gap-2"><Users className="size-4 text-subtle" aria-hidden /> {ngo.contact.name}</li>
              <li className="flex items-center gap-2"><Phone className="size-4 text-subtle" aria-hidden /> {ngo.contact.phone}</li>
              <li className="flex items-center gap-2"><Mail className="size-4 text-subtle" aria-hidden /> {ngo.contact.email}</li>
              <li className="flex items-center gap-2"><Clock className="size-4 text-subtle" aria-hidden /> {ngo.hours}</li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-bold">Review status</h3>
            <div className="mt-2">
              <VerificationBadge status={ngo.verification.status} />
            </div>
            <p className="mt-2 text-[13px] text-muted">{ngo.verification.note}</p>
            {ngo.verification.reviewedOn && <p className="mt-1 text-xs text-subtle">Simulated review date: {formatDate(ngo.verification.reviewedOn)}</p>}
            <p className="mt-2 text-xs text-subtle">Demo data — not a real-world verification.</p>
          </div>
        </div>
        <div>
          <h3 className="text-sm font-bold">Donation claims</h3>
          {assigned.length === 0 ? (
            <p className="mt-2 text-sm text-muted">No claims or offers for this organization in this demo session yet.</p>
          ) : (
            <ul className="mt-2 divide-y divide-line rounded-xl border border-line">
              {assigned.map(({ donation: d, claim }) => (
                <li key={claim.id}>
                  <Link href={`/dashboard/donations/${d.id}`} onClick={onClose} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm hover:bg-ivory">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{d.title}</span>
                      <span className="block text-xs text-muted tabular">
                        {claim.receivedQuantity ?? claim.quantity} {d.unit} · free
                      </span>
                    </span>
                    <ClaimBadge status={claim.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Dialog>
  );
}
