"use client";

import {
  Ban,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  HandHeart,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Siren,
  Store,
  Trash2,
  Trophy,
  Users,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { MetricCard, MetricSkeletons, PageHeader } from "@/components/dashboard/page-header";
import { Badge, ClaimBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/field";
import { EmptyState, Panel, PanelHeader, SegmentedControl } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { ROLE_LABEL } from "@/lib/auth";
import { deriveCases } from "@/lib/accountability";
import { DONOR_TYPE_LABEL, NGO_TYPE_LABEL } from "@/lib/constants";
import { useDemoState, useNow } from "@/lib/hooks";
import type { AdminAccount, AdminBusiness, AdminNgo, AdminOverview, ModerationAction } from "@/lib/server/admin";
import type { ClaimStatus, DonorType, NGO } from "@/lib/types";
import { cn, formatDateTime, formatMoney, formatNumber, formatQuantity } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Data                                                               */
/* ------------------------------------------------------------------ */

function useOverview() {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error ?? "Couldn't load admin data.");
      setData(json.data);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load admin data.");
    }
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    load();
    const t = window.setInterval(load, 15000);
    return () => window.clearInterval(t);
  }, [load]);
  return { data, error, reload: load };
}

type Ctx = ReturnType<typeof useOverview>;
const AdminCtx = createContext<Ctx | null>(null);

export function AdminDataProvider({ children }: { children: React.ReactNode }) {
  const value = useOverview();
  return <AdminCtx.Provider value={value}>{children}</AdminCtx.Provider>;
}

function useAdmin() {
  const ctx = useContext(AdminCtx);
  if (!ctx) throw new Error("useAdmin must be used inside AdminDataProvider");
  return ctx;
}

const bizType = (t: string) => DONOR_TYPE_LABEL[t as DonorType] ?? t;
const ngoType = (t: string) => NGO_TYPE_LABEL[t as NGO["type"]] ?? t;

/* ------------------------------------------------------------------ */
/* Status badges                                                      */
/* ------------------------------------------------------------------ */

function BizStatus({ s }: { s: AdminBusiness["approvalStatus"] }) {
  const meta = {
    approved: ["Approved", "bg-emerald-50 text-emerald-800 ring-emerald-600/20"],
    pending: ["Pending review", "bg-warning-soft text-warning-ink ring-warning/30"],
    rejected: ["Rejected / removed", "bg-danger-soft text-danger-ink ring-danger/20"],
    suspended: ["Suspended", "bg-stone-100 text-stone-700 ring-stone-500/20"],
  }[s];
  return <Badge className={meta[1]}>{meta[0]}</Badge>;
}

function NgoStatus({ n }: { n: Pick<AdminNgo, "verificationStatus" | "suspended"> }) {
  if (n.suspended) return <Badge className="bg-stone-100 text-stone-700 ring-stone-500/20">Suspended</Badge>;
  const meta = {
    verified: ["Verified", "bg-emerald-50 text-emerald-800 ring-emerald-600/20"],
    pending: ["Pending verification", "bg-warning-soft text-warning-ink ring-warning/30"],
    unverified: ["Not verified", "bg-danger-soft text-danger-ink ring-danger/20"],
  }[n.verificationStatus];
  return <Badge className={meta[1]}>{meta[0]}</Badge>;
}

/* ------------------------------------------------------------------ */
/* Moderation dialog                                                  */
/* ------------------------------------------------------------------ */

type Target = { kind: "business" | "ngo"; id: string; name: string; action: ModerationAction };

const ACTION_COPY: Record<ModerationAction, { title: string; button: string; body: string; danger?: boolean; noteLabel: string }> = {
  approve: { title: "Approve", button: "Approve", body: "They get full access straight away.", noteLabel: "Note (optional)" },
  reject: { title: "Reject", button: "Reject", body: "They can sign in but can't use the platform. They see your note.", danger: true, noteLabel: "Reason shown to them" },
  suspend: { title: "Suspend", button: "Suspend", body: "They're signed out and blocked until you restore them. Open NGO claims return to the pool; business listings are hidden.", danger: true, noteLabel: "Reason shown to them" },
  restore: { title: "Restore", button: "Restore access", body: "Their access comes back immediately.", noteLabel: "Note (optional)" },
  remove: {
    title: "Remove",
    button: "Remove permanently",
    body: "Accounts are blocked and live listings or open claims are withdrawn. If they have past rescues or sales, those records are kept for reporting; otherwise everything is deleted.",
    danger: true,
    noteLabel: "Reason (kept on record)",
  },
};

function ModerateDialog({ target, onClose }: { target: Target; onClose: () => void }) {
  const { reload } = useAdmin();
  const toast = useToast();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const copy = ACTION_COPY[target.action];

  const submit = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/${target.kind === "business" ? "businesses" : "ngos"}/${encodeURIComponent(target.id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: target.action, note }),
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error);
      toast({ title: "Done", description: json.data.message, variant: copy.danger ? "info" : "success" });
      await reload();
      onClose();
    } catch (e) {
      toast({ title: "Couldn't update", description: e instanceof Error ? e.message : "Try again.", variant: "error" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open
      onClose={() => !busy && onClose()}
      title={`${copy.title} ${target.name}?`}
      description={copy.body}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant={copy.danger ? "danger" : "primary"} onClick={submit} loading={busy}>
            {copy.button}
          </Button>
        </>
      }
    >
      <label className="block pb-2">
        <span className="mb-1.5 block text-sm font-medium">{copy.noteLabel}</span>
        <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder={copy.danger ? "e.g. License could not be verified with PFA." : ""} />
      </label>
    </Dialog>
  );
}

function useModeration() {
  const [target, setTarget] = useState<Target | null>(null);
  const dialog = target ? <ModerateDialog target={target} onClose={() => setTarget(null)} /> : null;
  return { open: setTarget, dialog };
}

function ActionButtons({ kind, id, name, actions, open }: { kind: Target["kind"]; id: string; name: string; actions: ModerationAction[]; open: (t: Target) => void }) {
  const icon: Record<ModerationAction, React.ReactNode> = {
    approve: <CheckCircle2 aria-hidden />,
    reject: <XCircle aria-hidden />,
    suspend: <Ban aria-hidden />,
    restore: <RotateCcw aria-hidden />,
    remove: <Trash2 aria-hidden />,
  };
  return (
    <div className="flex flex-wrap justify-end gap-1.5">
      {actions.map((a) => (
        <Button key={a} size="sm" variant={a === "approve" || a === "restore" ? "primary" : a === "remove" ? "ghost" : "secondary"} onClick={() => open({ kind, id, name, action: a })} className={a === "remove" ? "text-danger-ink" : undefined}>
          {icon[a]} {ACTION_COPY[a].title}
        </Button>
      ))}
    </div>
  );
}

function bizActions(b: AdminBusiness): ModerationAction[] {
  switch (b.approvalStatus) {
    case "pending":
      return ["approve", "reject"];
    case "approved":
      return ["suspend", "remove"];
    case "suspended":
      return ["restore", "remove"];
    case "rejected":
      return ["restore"];
  }
}
function ngoActions(n: AdminNgo): ModerationAction[] {
  if (n.suspended) return ["restore", "remove"];
  if (n.verificationStatus === "pending") return ["approve", "reject"];
  if (n.verificationStatus === "verified") return ["suspend", "remove"];
  return ["approve", "remove"];
}

/* ------------------------------------------------------------------ */
/* Shared bits                                                        */
/* ------------------------------------------------------------------ */

function Loading({ error, reload }: { error: string | null; reload: () => void }) {
  if (error)
    return (
      <Panel>
        <EmptyState
          icon={<XCircle aria-hidden />}
          title="Couldn't load admin data"
          description={error}
          action={
            <Button variant="secondary" onClick={reload}>
              <RefreshCw aria-hidden /> Try again
            </Button>
          }
        />
      </Panel>
    );
  return <MetricSkeletons />;
}

function Bar({ parts, total }: { parts: { value: number; cls: string; label: string }[]; total: number }) {
  return (
    <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-sand" role="img" aria-label={parts.map((p) => `${p.label} ${p.value}`).join(", ")}>
      {parts.map((p) => (
        <div key={p.label} className={p.cls} style={{ width: `${total ? (p.value / total) * 100 : 0}%` }} />
      ))}
    </div>
  );
}

function Search({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="h-10 max-w-xs" aria-label={placeholder} />;
}

/* ------------------------------------------------------------------ */
/* Overview                                                           */
/* ------------------------------------------------------------------ */

/** Banner on the admin home linking to open escalations. */
function EscalationBanner() {
  const { ready, donations, ngos } = useDemoState();
  const now = useNow();
  const cases = useMemo(() => (ready ? deriveCases(donations, ngos, now) : []), [ready, donations, ngos, now]);
  if (!cases.length) return null;
  const critical = cases.filter((c) => c.severity === "critical").length;
  return (
    <Link
      href="/admin/escalations"
      className="mb-5 flex items-center gap-3 rounded-2xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm font-semibold text-danger-ink transition hover:brightness-95"
    >
      <Siren className="size-5" aria-hidden />
      {cases.length} open escalation{cases.length === 1 ? "" : "s"}
      {critical > 0 && ` · ${critical} critical`}
      <span className="ml-auto">Open queue →</span>
    </Link>
  );
}

export function AdminHome() {
  const { data, error, reload } = useAdmin();
  if (!data) return <><PageHeader title="Admin overview" description="Everything happening on SharePlate." /><Loading error={error} reload={reload} /></>;
  const { totals } = data;
  const pending = totals.pendingBusinesses + totals.pendingNgos;
  const topNgos = [...data.ngos].filter((n) => n.mealsReceived > 0 || n.openClaims > 0).sort((a, b) => b.mealsReceived - a.mealsReceived).slice(0, 6);
  const topBiz = [...data.businesses].filter((b) => b.mealsListed > 0).sort((a, b) => b.mealsSold + b.mealsDonated - (a.mealsSold + a.mealsDonated)).slice(0, 6);
  const maxNgo = Math.max(1, ...topNgos.map((n) => n.mealsReceived));

  return (
    <>
      <PageHeader
        title="Admin overview"
        description="Platform-wide activity across every business, NGO and customer. Figures are meals' worth, from real records in the database."
      />
      <EscalationBanner />
      {pending > 0 && (
        <Link href="/admin/approvals" className="mb-5 flex items-center gap-3 rounded-2xl border border-warning/40 bg-warning-soft px-4 py-3 text-sm font-semibold text-warning-ink transition hover:brightness-95">
          <ClipboardCheck className="size-5" aria-hidden />
          {pending} registration{pending === 1 ? "" : "s"} waiting for review
          <span className="ml-auto">Review →</span>
        </Link>
      )}
      <div className="stagger grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <MetricCard accent label="Meals sold" value={formatNumber(totals.mealsSold)} icon={<ShoppingBag aria-hidden />} hint={`${formatMoney(totals.revenue)} recovered by businesses`} />
        <MetricCard tone="green" label="Meals donated" value={formatNumber(totals.mealsDonated)} icon={<HandHeart aria-hidden />} hint="Confirmed received by NGOs" />
        <MetricCard tone="orange" label="Businesses" value={data.businesses.filter((b) => b.approvalStatus === "approved").length} icon={<Store aria-hidden />} hint={`${totals.activeListings} live listings`} />
        <MetricCard tone="sky" label="Verified NGOs" value={data.ngos.filter((n) => n.verificationStatus === "verified" && !n.suspended).length} icon={<ShieldCheck aria-hidden />} hint={`${data.accounts.length} accounts in total`} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Panel>
          <PanelHeader title="NGOs receiving the most food" description="Meals confirmed received" action={<Trophy className="size-5 text-sun-dark" aria-hidden />} />
          {topNgos.length === 0 ? (
            <EmptyState icon={<HandHeart aria-hidden />} title="No rescues yet" description="NGO activity appears here." />
          ) : (
            <ol className="mt-4 space-y-4">
              {topNgos.map((n, i) => (
                <li key={n.id}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate font-semibold">
                      <span className="mr-2 text-subtle tabular">{i + 1}.</span>
                      {n.name}
                    </span>
                    <span className="shrink-0 tabular text-muted">
                      <span className="font-bold text-ink">{formatNumber(n.mealsReceived)}</span> meals · {n.rescues} rescue{n.rescues === 1 ? "" : "s"}
                    </span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-sand">
                    <div className="h-full rounded-full bg-emerald" style={{ width: `${(n.mealsReceived / maxNgo) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Panel>
        <Panel>
          <PanelHeader title="Sold vs donated by business" description="Meals' worth of each business's surplus" />
          <div className="mt-2 flex gap-4 text-xs text-muted">
            <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-full bg-tangerine" />Sold</span>
            <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-full bg-emerald" />Donated</span>
            <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-full bg-sand ring-1 ring-line" />Unclaimed / open</span>
          </div>
          {topBiz.length === 0 ? (
            <EmptyState icon={<Store aria-hidden />} title="No listings yet" description="Business activity appears here." />
          ) : (
            <ul className="mt-4 space-y-4">
              {topBiz.map((b) => (
                <li key={b.id}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate font-semibold">{b.name}</span>
                    <span className="shrink-0 tabular text-muted">
                      <span className="font-semibold text-tangerine-dark">{formatNumber(b.mealsSold)}</span> sold ·{" "}
                      <span className="font-semibold text-emerald-dark">{formatNumber(b.mealsDonated)}</span> donated
                    </span>
                  </div>
                  <Bar
                    total={b.mealsListed}
                    parts={[
                      { value: b.mealsSold, cls: "bg-tangerine", label: "Sold" },
                      { value: b.mealsDonated, cls: "bg-emerald", label: "Donated" },
                    ]}
                  />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Approvals                                                          */
/* ------------------------------------------------------------------ */

export function AdminApprovals() {
  const { data, error, reload } = useAdmin();
  const mod = useModeration();
  const head = <PageHeader title="Approvals" description="New businesses and NGOs wait here until you check their license or registration." />;
  if (!data) return <>{head}<Loading error={error} reload={reload} /></>;
  const biz = data.businesses.filter((b) => b.approvalStatus === "pending");
  const ngos = data.ngos.filter((n) => n.verificationStatus === "pending" && !n.suspended);

  const Row = ({ title, sub, details, actions }: { title: string; sub: string; details: [string, string | null][]; actions: React.ReactNode }) => (
    <li className="flex flex-col gap-4 p-5 lg:flex-row lg:items-start">
      <div className="min-w-0 flex-1">
        <p className="font-bold">{title}</p>
        <p className="text-sm text-muted">{sub}</p>
        <dl className="mt-3 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
          {details.map(([k, v]) => (
            <div key={k} className="flex gap-2">
              <dt className="shrink-0 text-muted">{k}:</dt>
              <dd className="min-w-0 truncate font-medium">{v || "—"}</dd>
            </div>
          ))}
        </dl>
      </div>
      {actions}
    </li>
  );

  return (
    <>
      {head}
      <div className="space-y-6">
        <Panel className="overflow-hidden">
          <PanelHeader title={`Food businesses (${biz.length})`} description="Check the food authority license before approving" />
          {biz.length === 0 ? (
            <EmptyState icon={<CheckCircle2 aria-hidden />} title="No businesses waiting" description="New restaurant, bakery, wedding hall and event registrations appear here." />
          ) : (
            <ul className="mt-3 divide-y divide-line border-t border-line">
              {biz.map((b) => (
                <Row
                  key={b.id}
                  title={b.name}
                  sub={`${bizType(b.type)} · ${b.area} · registered ${formatDateTime(b.createdAt)}`}
                  details={[
                    ["License", b.licenseNumber],
                    ["Contact", b.contactName],
                    ["Phone", b.contactPhone],
                    ["Email", b.contactEmail],
                    ["Address", b.address],
                  ]}
                  actions={<ActionButtons kind="business" id={b.id} name={b.name} actions={["approve", "reject"]} open={mod.open} />}
                />
              ))}
            </ul>
          )}
        </Panel>
        <Panel className="overflow-hidden">
          <PanelHeader title={`NGOs (${ngos.length})`} description="Check the registration number before verifying" />
          {ngos.length === 0 ? (
            <EmptyState icon={<CheckCircle2 aria-hidden />} title="No NGOs waiting" description="New NGO registrations appear here." />
          ) : (
            <ul className="mt-3 divide-y divide-line border-t border-line">
              {ngos.map((n) => (
                <Row
                  key={n.id}
                  title={n.name}
                  sub={`${ngoType(n.type)} · ${n.area} · registered ${formatDateTime(n.createdAt)}`}
                  details={[
                    ["Registration", n.registrationNumber],
                    ["Contact", n.contactName],
                    ["Phone", n.contactPhone],
                    ["Email", n.contactEmail],
                    ["Capacity", `${n.dailyCapacityMeals} meals / day`],
                    ["Address", n.address],
                  ]}
                  actions={<ActionButtons kind="ngo" id={n.id} name={n.name} actions={["approve", "reject"]} open={mod.open} />}
                />
              ))}
            </ul>
          )}
        </Panel>
      </div>
      {mod.dialog}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Businesses & NGOs directories                                      */
/* ------------------------------------------------------------------ */

type Filter = "all" | "active" | "pending" | "blocked";

export function AdminBusinesses() {
  const { data, error, reload } = useAdmin();
  const mod = useModeration();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const head = <PageHeader title="Businesses" description="Every restaurant, bakery, caterer, wedding hall and event organizer, with what each one sold and donated." />;
  const list = useMemo(() => {
    if (!data) return [];
    const term = q.trim().toLowerCase();
    return data.businesses.filter((b) => {
      if (filter === "active" && b.approvalStatus !== "approved") return false;
      if (filter === "pending" && b.approvalStatus !== "pending") return false;
      if (filter === "blocked" && b.approvalStatus !== "suspended" && b.approvalStatus !== "rejected") return false;
      return !term || [b.name, b.area, b.contactName, b.type].some((v) => v.toLowerCase().includes(term));
    });
  }, [data, q, filter]);
  if (!data) return <>{head}<Loading error={error} reload={reload} /></>;

  return (
    <>
      {head}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Search value={q} onChange={setQ} placeholder="Search businesses" />
        <SegmentedControl<Filter>
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All" },
            { value: "active", label: "Approved" },
            { value: "pending", label: "Pending" },
            { value: "blocked", label: "Suspended / removed" },
          ]}
          label="Filter businesses"
        />
      </div>
      <Panel className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                <th className="px-5 py-3 font-semibold">Business</th>
                <th className="px-3 py-3 font-semibold">Status</th>
                <th className="px-3 py-3 text-right font-semibold">Listings</th>
                <th className="px-3 py-3 text-right font-semibold">Sold</th>
                <th className="px-3 py-3 text-right font-semibold">Donated</th>
                <th className="px-3 py-3 text-right font-semibold">Revenue</th>
                <th className="px-5 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.map((b) => (
                <tr key={b.id} className="border-b border-line/70 align-top last:border-0">
                  <td className="px-5 py-3">
                    <p className="font-semibold">{b.name}</p>
                    <p className="text-xs text-muted">
                      {bizType(b.type)} · {b.area}
                      {b.licenseNumber && ` · ${b.licenseNumber}`}
                    </p>
                    {b.reviewNote && b.approvalStatus !== "approved" && <p className="mt-1 text-xs text-danger-ink">“{b.reviewNote}”</p>}
                  </td>
                  <td className="px-3 py-3">
                    <BizStatus s={b.approvalStatus} />
                  </td>
                  <td className="px-3 py-3 text-right tabular">{b.listings}</td>
                  <td className="px-3 py-3 text-right tabular font-semibold text-tangerine-dark">{formatNumber(b.mealsSold)}</td>
                  <td className="px-3 py-3 text-right tabular font-semibold text-emerald-dark">{formatNumber(b.mealsDonated)}</td>
                  <td className="px-3 py-3 text-right tabular">{formatMoney(b.revenue)}</td>
                  <td className="px-5 py-3">
                    <ActionButtons kind="business" id={b.id} name={b.name} actions={bizActions(b)} open={mod.open} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {list.length === 0 && <EmptyState icon={<Building2 aria-hidden />} title="No businesses match" description="Try a different search or filter." />}
        </div>
      </Panel>
      <p className="mt-3 text-xs text-muted">Sold and donated are meals&apos; worth: sold counts completed customer pickups, donated counts food NGOs confirmed receiving.</p>
      {mod.dialog}
    </>
  );
}

export function AdminNgos() {
  const { data, error, reload } = useAdmin();
  const mod = useModeration();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const head = <PageHeader title="NGOs" description="Every registered organization, how much food each one received, and its reliability." />;
  const list = useMemo(() => {
    if (!data) return [];
    const term = q.trim().toLowerCase();
    return data.ngos
      .filter((n) => {
        if (filter === "active" && (n.verificationStatus !== "verified" || n.suspended)) return false;
        if (filter === "pending" && (n.verificationStatus !== "pending" || n.suspended)) return false;
        if (filter === "blocked" && !n.suspended && n.verificationStatus !== "unverified") return false;
        return !term || [n.name, n.area, n.contactName].some((v) => v.toLowerCase().includes(term));
      })
      .sort((a, b) => b.mealsReceived - a.mealsReceived);
  }, [data, q, filter]);
  if (!data) return <>{head}<Loading error={error} reload={reload} /></>;

  return (
    <>
      {head}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Search value={q} onChange={setQ} placeholder="Search NGOs" />
        <SegmentedControl<Filter>
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All" },
            { value: "active", label: "Verified" },
            { value: "pending", label: "Pending" },
            { value: "blocked", label: "Suspended / unverified" },
          ]}
          label="Filter NGOs"
        />
      </div>
      <Panel className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                <th className="px-5 py-3 font-semibold">NGO</th>
                <th className="px-3 py-3 font-semibold">Status</th>
                <th className="px-3 py-3 text-right font-semibold">Meals received</th>
                <th className="px-3 py-3 text-right font-semibold">Rescues</th>
                <th className="px-3 py-3 text-right font-semibold">Open</th>
                <th className="px-3 py-3 text-right font-semibold">Declined</th>
                <th className="px-5 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.map((n) => (
                <tr key={n.id} className="border-b border-line/70 align-top last:border-0">
                  <td className="px-5 py-3">
                    <p className="font-semibold">{n.name}</p>
                    <p className="text-xs text-muted">
                      {ngoType(n.type)} · {n.area}
                      {n.registrationNumber && ` · ${n.registrationNumber}`}
                    </p>
                  </td>
                  <td className="px-3 py-3">
                    <NgoStatus n={n} />
                  </td>
                  <td className="px-3 py-3 text-right font-semibold tabular text-emerald-dark">{formatNumber(n.mealsReceived)}</td>
                  <td className="px-3 py-3 text-right tabular">{n.rescues}</td>
                  <td className="px-3 py-3 text-right tabular">{n.openClaims}</td>
                  <td className={cn("px-3 py-3 text-right tabular", n.declined > 2 && "font-semibold text-warning-ink")}>{n.declined}</td>
                  <td className="px-5 py-3">
                    <ActionButtons kind="ngo" id={n.id} name={n.name} actions={ngoActions(n)} open={mod.open} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {list.length === 0 && <EmptyState icon={<HandHeart aria-hidden />} title="No NGOs match" description="Try a different search or filter." />}
        </div>
      </Panel>
      {mod.dialog}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Rescues & accounts                                                 */
/* ------------------------------------------------------------------ */

export function AdminRescues() {
  const { data, error, reload } = useAdmin();
  const [filter, setFilter] = useState<"open" | "done" | "all">("open");
  const head = <PageHeader title="Rescues" description="Every donation hand-off between a business and an NGO, newest first." />;
  if (!data) return <>{head}<Loading error={error} reload={reload} /></>;
  const list = data.rescues.filter((r) =>
    filter === "all" ? true : filter === "open" ? ["offered", "accepted", "picked_up"].includes(r.status) : ["received", "declined", "released"].includes(r.status),
  );
  return (
    <>
      {head}
      <SegmentedControl
        value={filter}
        onChange={setFilter}
        options={[
          { value: "open", label: "In progress" },
          { value: "done", label: "Closed" },
          { value: "all", label: "All" },
        ]}
        label="Filter rescues"
        className="mb-4"
      />
      <Panel className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                <th className="px-5 py-3 font-semibold">Food</th>
                <th className="px-3 py-3 font-semibold">From → To</th>
                <th className="px-3 py-3 font-semibold">Status</th>
                <th className="px-3 py-3 text-right font-semibold">Quantity</th>
                <th className="px-5 py-3 text-right font-semibold">Updated</th>
              </tr>
            </thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id} className="border-b border-line/70 last:border-0">
                  <td className="px-5 py-3 font-semibold">{r.listingTitle}</td>
                  <td className="px-3 py-3 text-muted">
                    {r.businessName} → <span className="text-ink">{r.ngoName}</span>
                  </td>
                  <td className="px-3 py-3">
                    <ClaimBadge status={r.status as ClaimStatus} />
                  </td>
                  <td className="px-3 py-3 text-right tabular">
                    {r.status === "received" && r.receivedQuantity != null ? `${formatQuantity(r.receivedQuantity, r.unit)} of ${r.quantity}` : formatQuantity(r.quantity, r.unit)}
                  </td>
                  <td className="px-5 py-3 text-right text-muted">{formatDateTime(r.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {list.length === 0 && <EmptyState icon={<HandHeart aria-hidden />} title="Nothing here" description="Rescues appear as businesses offer food to NGOs." />}
        </div>
      </Panel>
    </>
  );
}

export function AdminAccounts() {
  const { data, error, reload } = useAdmin();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const head = <PageHeader title="Accounts" description="Everyone who can sign in to SharePlate." />;
  if (!data) return <>{head}<Loading error={error} reload={reload} /></>;
  const term = q.trim().toLowerCase();
  const list = data.accounts.filter((a) => !term || [a.name, a.email, a.orgName ?? "", a.role].some((v) => v.toLowerCase().includes(term)));

  const toggle = async (a: AdminAccount) => {
    setBusy(a.id);
    try {
      const res = await fetch(`/api/admin/accounts/${encodeURIComponent(a.id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: a.status === "active" ? "suspended" : "active" }),
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error);
      toast({ title: "Updated", description: json.data.message, variant: "success" });
      await reload();
    } catch (e) {
      toast({ title: "Couldn't update", description: e instanceof Error ? e.message : "Try again.", variant: "error" });
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      {head}
      <div className="mb-4">
        <Search value={q} onChange={setQ} placeholder="Search accounts" />
      </div>
      <Panel className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                <th className="px-5 py-3 font-semibold">Name</th>
                <th className="px-3 py-3 font-semibold">Role</th>
                <th className="px-3 py-3 font-semibold">Organization</th>
                <th className="px-3 py-3 font-semibold">Last sign-in</th>
                <th className="px-5 py-3 text-right font-semibold">Access</th>
              </tr>
            </thead>
            <tbody>
              {list.map((a) => (
                <tr key={a.id} className="border-b border-line/70 last:border-0">
                  <td className="px-5 py-3">
                    <p className="font-semibold">{a.name}</p>
                    <p className="text-xs text-muted">{a.email}</p>
                  </td>
                  <td className="px-3 py-3">
                    <Badge className="bg-sand text-ink ring-line">{ROLE_LABEL[a.role]}</Badge>
                  </td>
                  <td className="px-3 py-3 text-muted">{a.orgName ?? "—"}</td>
                  <td className="px-3 py-3 text-muted">{a.lastLoginAt ? formatDateTime(a.lastLoginAt) : "Never"}</td>
                  <td className="px-5 py-3 text-right">
                    {a.role === "admin" ? (
                      <span className="text-xs text-muted">Admin</span>
                    ) : (
                      <Button size="sm" variant={a.status === "active" ? "secondary" : "primary"} onClick={() => toggle(a)} loading={busy === a.id} disabled={Boolean(busy)}>
                        {a.status === "active" ? (
                          <>
                            <Ban aria-hidden /> Suspend
                          </>
                        ) : (
                          <>
                            <RotateCcw aria-hidden /> Reactivate
                          </>
                        )}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {list.length === 0 && <EmptyState icon={<Users aria-hidden />} title="No accounts match" description="Try a different search." />}
        </div>
      </Panel>
    </>
  );
}
