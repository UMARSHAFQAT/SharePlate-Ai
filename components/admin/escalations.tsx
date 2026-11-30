"use client";

import { AlarmClock, CheckCircle2, Mail, Phone, RotateCcw, ShieldAlert, ShieldCheck, Siren, TriangleAlert, XCircle } from "lucide-react";
import { useMemo, useState } from "react";
import { MetricCard, MetricSkeletons, PageHeader } from "@/components/dashboard/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Textarea } from "@/components/ui/field";
import { EmptyState, Panel, SegmentedControl } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { CASE_KIND_LABEL, type CaseSeverity, type EscalationCase, deriveCases } from "@/lib/accountability";
import { useDemoState, useNow } from "@/lib/hooks";
import { resolveCase, updateClaimStatus } from "@/lib/services/donations";
import type { CaseResolution } from "@/lib/types";
import { cn, formatDateTime, formatRelative } from "@/lib/utils";

const SEVERITY_STYLE: Record<CaseSeverity, { badge: string; bar: string; label: string }> = {
  critical: { badge: "bg-danger-soft text-danger-ink ring-danger/30", bar: "bg-danger", label: "Critical" },
  high: { badge: "bg-warning-soft text-warning-ink ring-warning/30", bar: "bg-warning", label: "High" },
  medium: { badge: "bg-sky-50 text-sky-800 ring-sky-600/20", bar: "bg-sky-500", label: "Medium" },
};

type Filter = "open" | "critical" | "closed";

/** Admin queue of unresolved cases: missed pickups, unanswered offers, short deliveries, safety reports… */
export function AdminEscalations() {
  const { ready, donations, ngos } = useDemoState();
  const now = useNow();
  const [filter, setFilter] = useState<Filter>("open");
  const [closing, setClosing] = useState<EscalationCase | null>(null);

  const cases = useMemo(() => deriveCases(donations, ngos, now), [donations, ngos, now]);
  const closed = useMemo(
    () =>
      donations
        .flatMap((d) => (d.caseResolutions ?? []).map((r) => ({ ...r, listingTitle: d.title })))
        .sort((a, b) => b.at.localeCompare(a.at)),
    [donations],
  );
  const shown = filter === "critical" ? cases.filter((c) => c.severity === "critical") : cases;

  return (
    <>
      <PageHeader
        title="Escalations"
        description="Every rescue that needs a human: missed or at-risk pickups, offers nobody answered, short deliveries, unconfirmed distribution and food-safety reports. Cases update live and disappear once the problem is fixed."
      />
      {!ready ? (
        <MetricSkeletons />
      ) : (
        <div className="stagger grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <MetricCard accent label="Open cases" value={cases.length} icon={<Siren aria-hidden />} hint="Need an admin decision" />
          <MetricCard tone="orange" label="Critical" value={cases.filter((c) => c.severity === "critical").length} icon={<TriangleAlert aria-hidden />} hint="Act on these first" />
          <MetricCard
            tone="sky"
            label="Pickups at risk or missed"
            value={cases.filter((c) => c.kind === "pickup_at_risk" || c.kind === "missed_pickup").length}
            icon={<AlarmClock aria-hidden />}
            hint="Accepted but not collected"
          />
          <MetricCard tone="green" label="Safety reports" value={cases.filter((c) => c.kind === "safety").length} icon={<ShieldAlert aria-hidden />} hint="Open food-safety reports" />
        </div>
      )}

      <SegmentedControl
        value={filter}
        onChange={setFilter}
        options={[
          { value: "open", label: `Open (${cases.length})` },
          { value: "critical", label: "Critical only" },
          { value: "closed", label: `Closed (${closed.length})` },
        ]}
        label="Filter escalations"
        className="my-5"
      />

      {filter === "closed" ? (
        <ClosedList items={closed} />
      ) : shown.length === 0 ? (
        <Panel>
          <EmptyState
            icon={<ShieldCheck aria-hidden />}
            title={ready ? "No open escalations" : "Loading…"}
            description="Every pickup is on time, every offer has an answer and no safety issues are open."
          />
        </Panel>
      ) : (
        <ul className="space-y-3" aria-label="Open escalation cases">
          {shown.map((c) => (
            <CaseCard key={c.id} item={c} now={now} onClose={() => setClosing(c)} />
          ))}
        </ul>
      )}
      {closing && <CloseCaseDialog item={closing} onClose={() => setClosing(null)} />}
    </>
  );
}

function CaseCard({ item: c, now, onClose }: { item: EscalationCase; now: number; onClose: () => void }) {
  const toast = useToast();
  const [releasing, setReleasing] = useState(false);
  const style = SEVERITY_STYLE[c.severity];

  const release = async () => {
    if (!c.claimId) return;
    setReleasing(true);
    const res = await updateClaimStatus(c.listingId, c.claimId, "released");
    setReleasing(false);
    if (!res.ok) {
      toast({ title: "Couldn't release", description: res.error, variant: "error" });
      return;
    }
    toast({
      title: "Claim released",
      description: `The food is back in the donation pool. ${c.business.name} can re-match it with the AI Rescue Coordinator.`,
      variant: "success",
    });
  };

  return (
    <li className="relative overflow-hidden rounded-2xl border border-line bg-white shadow-soft">
      <span className={cn("absolute inset-y-0 left-0 w-1", style.bar)} aria-hidden />
      <div className="flex flex-col gap-4 p-4 pl-5 sm:p-5 sm:pl-6 lg:flex-row lg:items-start">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className={style.badge}>{style.label}</Badge>
            <Badge className="bg-sand text-ink ring-line">{CASE_KIND_LABEL[c.kind]}</Badge>
            <span className="text-xs text-subtle">
              {c.listingId} · {formatRelative(c.at, now)}
            </span>
          </div>
          <p className="mt-2 font-bold">{c.title}</p>
          <p className="mt-0.5 text-sm text-muted">{c.detail}</p>
          <p className="mt-1 text-xs text-muted">
            Batch: <span className="font-semibold text-ink">{c.listingTitle}</span>
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <Contact label="Business" name={c.business.name} person={c.business.contactName} phone={c.business.phone} email={c.business.email} />
            {c.ngo && <Contact label="NGO" name={c.ngo.name} person={c.ngo.contactName} phone={c.ngo.phone} email={c.ngo.email} />}
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2 lg:flex-col lg:items-stretch">
          {c.canRelease && c.claimId && (
            <Button size="sm" variant="secondary" onClick={release} loading={releasing}>
              <RotateCcw aria-hidden /> Release &amp; re-match
            </Button>
          )}
          <Button size="sm" onClick={onClose}>
            <CheckCircle2 aria-hidden /> Close case
          </Button>
        </div>
      </div>
    </li>
  );
}

function Contact({ label, name, person, phone, email }: { label: string; name: string; person: string; phone: string; email?: string }) {
  return (
    <div className="rounded-xl bg-ivory px-3 py-2 text-xs">
      <p className="text-subtle">{label}</p>
      <p className="font-semibold text-ink">{name}</p>
      {person && <p className="text-muted">{person}</p>}
      <div className="mt-1 flex flex-wrap gap-3">
        {phone && (
          <a href={`tel:${phone.replace(/\s/g, "")}`} className="inline-flex items-center gap-1 font-semibold text-emerald hover:underline">
            <Phone className="size-3" aria-hidden /> {phone}
          </a>
        )}
        {email && (
          <a href={`mailto:${email}`} className="inline-flex items-center gap-1 font-semibold text-emerald hover:underline">
            <Mail className="size-3" aria-hidden /> Email
          </a>
        )}
      </div>
    </div>
  );
}

function CloseCaseDialog({ item, onClose }: { item: EscalationCase; onClose: () => void }) {
  const toast = useToast();
  const [action, setAction] = useState<CaseResolution["action"]>("resolved");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    const res = await resolveCase(item.listingId, { caseId: item.id, action, note });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    toast({ title: action === "resolved" ? "Case resolved" : "Case dismissed", description: "Recorded on the batch timeline.", variant: "success" });
    onClose();
  };

  return (
    <Dialog
      open
      onClose={() => !busy && onClose()}
      title="Close this case"
      description={`${CASE_KIND_LABEL[item.kind]} · ${item.listingTitle}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={submit} loading={busy} disabled={action === "resolved" && note.trim().length < 3}>
            {action === "resolved" ? "Mark resolved" : "Dismiss"}
          </Button>
        </>
      }
    >
      <div className="space-y-4 pb-2">
        <SegmentedControl
          value={action}
          onChange={setAction}
          options={[
            { value: "resolved", label: "Resolved" },
            { value: "dismissed", label: "Dismiss (not an issue)" },
          ]}
          label="Outcome"
        />
        <Field label="What was done?" error={error ?? undefined} hint="e.g. Called the NGO, pickup rescheduled for 8 pm." required={action === "resolved"} optional={action === "dismissed"}>
          {(p) => <Textarea {...p} data-autofocus value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} className="min-h-20" />}
        </Field>
      </div>
    </Dialog>
  );
}

function ClosedList({ items }: { items: (CaseResolution & { listingTitle: string })[] }) {
  if (!items.length)
    return (
      <Panel>
        <EmptyState icon={<CheckCircle2 aria-hidden />} title="No closed cases yet" description="Cases you resolve or dismiss are kept here as an audit trail." />
      </Panel>
    );
  return (
    <Panel className="overflow-hidden">
      <ul className="divide-y divide-line">
        {items.map((r) => (
          <li key={`${r.caseId}-${r.at}`} className="flex items-start gap-3 px-5 py-3.5">
            {r.action === "resolved" ? (
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald" aria-hidden />
            ) : (
              <XCircle className="mt-0.5 size-4 shrink-0 text-subtle" aria-hidden />
            )}
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-semibold">
                {CASE_KIND_LABEL[r.caseId.split(":")[0] as keyof typeof CASE_KIND_LABEL] ?? "Case"} · {r.listingTitle}
              </p>
              <p className="text-muted">{r.note || "No note"}</p>
            </div>
            <span className="shrink-0 text-right text-xs text-muted">
              {r.action === "resolved" ? "Resolved" : "Dismissed"} by {r.actor}
              <br />
              {formatDateTime(r.at)}
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
