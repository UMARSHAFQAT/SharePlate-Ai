"use client";

import { AlarmClock, KeyRound, ShieldAlert, ShieldCheck, Users } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { SAFETY_REASON_LABEL, minutesLeft, normalizeCode, pickupAtRisk } from "@/lib/accountability";
import { confirmDistribution, reportSafetyIssue, updateClaimStatus } from "@/lib/services/donations";
import type { Donation, DonationClaim, SafetyReason } from "@/lib/types";
import { cn, formatDateTime, formatQuantity, toMeals } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Business side: the code to show at handover                          */
/* ------------------------------------------------------------------ */

/** Shown to the business on accepted claims: the NGO types this code to confirm pickup. */
export function PickupCodeCard({ claim, className }: { claim: DonationClaim; className?: string }) {
  if (claim.status !== "accepted" || !claim.pickupCode) return null;
  const code = claim.pickupCode;
  return (
    <div className={cn("flex items-center gap-3 rounded-xl border border-emerald/30 bg-lime-soft/50 p-3", className)}>
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-forest text-lime">
        <KeyRound className="size-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-forest">Pickup code: show this to the NGO at handover</p>
        <p className="text-[11px] text-muted">They enter it in their panel to prove the food changed hands. Never share it before they arrive.</p>
      </div>
      <span className="font-mono text-xl font-extrabold tracking-[0.25em] text-ink tabular" aria-label={`Pickup code ${code.split("").join(" ")}`}>
        {code.slice(0, 3)} {code.slice(3)}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Status lines                                                          */
/* ------------------------------------------------------------------ */

/** Pickup verification, distribution and deadline status for a claim. */
export function ClaimAccountability({ donation, claim, now }: { donation: Donation; claim: DonationClaim; now: number }) {
  const risk = pickupAtRisk(donation, claim, now);
  const missed = claim.status === "accepted" && minutesLeft(donation, now) <= 0;
  const reports = (donation.safetyReports ?? []).filter((r) => r.claimId === claim.id);
  if (!risk && !missed && !claim.pickupVerifiedAt && !claim.distributedAt && !reports.length) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs">
      {missed && (
        <span className="inline-flex items-center gap-1 font-semibold text-danger-ink">
          <AlarmClock className="size-3.5" aria-hidden /> Pickup missed: safe collection time has passed
        </span>
      )}
      {risk && (
        <span className="inline-flex items-center gap-1 font-semibold text-danger-ink">
          <AlarmClock className="size-3.5" aria-hidden /> Collect within {minutesLeft(donation, now)} min
        </span>
      )}
      {claim.pickupVerifiedAt && (
        <span className="inline-flex items-center gap-1 text-emerald">
          <ShieldCheck className="size-3.5" aria-hidden /> Handover verified with code · {formatDateTime(claim.pickupVerifiedAt)}
        </span>
      )}
      {claim.distributedAt && (
        <span className="inline-flex items-center gap-1 text-emerald">
          <Users className="size-3.5" aria-hidden /> {claim.distributedMeals} meals served
          {claim.distributionNote ? ` · ${claim.distributionNote}` : ""}
        </span>
      )}
      {reports.map((r) => (
        <span key={r.id} className="inline-flex items-center gap-1 font-semibold text-danger-ink">
          <ShieldAlert className="size-3.5" aria-hidden /> Safety report: {SAFETY_REASON_LABEL[r.reason]}
        </span>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* NGO side: enter code, confirm distribution, report a problem          */
/* ------------------------------------------------------------------ */

export function PickupCodeDialog({ donation, claim, onClose }: { donation: Donation; claim: DonationClaim; onClose: () => void }) {
  const toast = useToast();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const valid = normalizeCode(code).length === 6;

  const submit = async () => {
    setBusy(true);
    setError(null);
    const res = await updateClaimStatus(donation.id, claim.id, "picked_up", { pickupCode: normalizeCode(code) });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    toast({ title: "Pickup verified", description: "Handover confirmed with the business's code. Confirm receipt once the food is back.", variant: "success" });
    onClose();
  };

  return (
    <Dialog
      open
      onClose={() => !busy && onClose()}
      title="Confirm pickup with the handover code"
      description={`Ask ${donation.donor.name} for the 6-digit code on their screen. It proves you collected ${formatQuantity(claim.quantity, donation.unit)} in person.`}
      icon={
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-lime text-forest">
          <KeyRound className="size-5" aria-hidden />
        </span>
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={submit} loading={busy} disabled={!valid}>
            Verify &amp; confirm pickup
          </Button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (valid && !busy) void submit();
        }}
        className="pb-2"
      >
        <Field label="Pickup code" error={error ?? undefined} hint="6 digits, e.g. 482 913">
          {(p) => (
            <Input
              {...p}
              data-autofocus
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={7}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="••• •••"
              className="h-14 text-center font-mono text-2xl tracking-[0.4em]"
            />
          )}
        </Field>
      </form>
    </Dialog>
  );
}

export function DistributionDialog({ donation, claim, onClose }: { donation: Donation; claim: DonationClaim; onClose: () => void }) {
  const toast = useToast();
  const received = claim.receivedQuantity ?? claim.quantity;
  const [meals, setMeals] = useState(String(toMeals(received, donation.unit)));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const valid = /^\d+$/.test(meals);

  const submit = async () => {
    setBusy(true);
    setError(null);
    const res = await confirmDistribution(donation.id, claim.id, { mealsServed: Number(meals), note: note.trim() || undefined });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    toast({ title: "Distribution confirmed", description: `${meals} meals served. This closes the loop for ${donation.donor.name}.`, variant: "success" });
    onClose();
  };

  return (
    <Dialog
      open
      onClose={() => !busy && onClose()}
      title="Confirm the food reached people"
      description={`You received ${formatQuantity(received, donation.unit)} of ${donation.title} (≈ ${toMeals(received, donation.unit)} meals). How many meals did you serve?`}
      icon={
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-lime text-forest">
          <Users className="size-5" aria-hidden />
        </span>
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={submit} loading={busy} disabled={!valid}>
            Confirm distribution
          </Button>
        </>
      }
    >
      <div className="space-y-4 pb-2">
        <Field label="Meals served" error={error ?? (valid ? undefined : "Enter a whole number.")} required>
          {(p) => <Input {...p} data-autofocus inputMode="numeric" value={meals} onChange={(e) => setMeals(e.target.value)} />}
        </Field>
        <Field label="Where did it go?" hint="e.g. Evening meal at the shelter, 42 residents" optional>
          {(p) => <Textarea {...p} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} className="min-h-20" />}
        </Field>
      </div>
    </Dialog>
  );
}

export function SafetyReportDialog({
  donation,
  claim,
  reporterRole,
  onClose,
}: {
  donation: Donation;
  claim?: DonationClaim;
  reporterRole: string;
  onClose: () => void;
}) {
  const toast = useToast();
  const [reason, setReason] = useState<SafetyReason>("spoiled");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const valid = details.trim().length >= 5;

  const submit = async () => {
    setBusy(true);
    setError(null);
    const res = await reportSafetyIssue(donation.id, { claimId: claim?.id, reason, details, reporterRole });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    toast({ title: "Safety issue reported", description: "An admin has been alerted and will follow up. Don't serve food you think is unsafe.", variant: "info" });
    onClose();
  };

  return (
    <Dialog
      open
      onClose={() => !busy && onClose()}
      title="Report a food-safety problem"
      description={`${donation.title} from ${donation.donor.name}. Reports go straight to the SharePlate admin team.`}
      icon={
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-danger-soft text-danger-ink">
          <ShieldAlert className="size-5" aria-hidden />
        </span>
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="danger" onClick={submit} loading={busy} disabled={!valid}>
            Send report
          </Button>
        </>
      }
    >
      <div className="space-y-4 pb-2">
        <Field label="What's wrong?" required>
          {(p) => (
            <Select {...p} value={reason} onChange={(e) => setReason(e.target.value as SafetyReason)}>
              {(Object.keys(SAFETY_REASON_LABEL) as SafetyReason[]).map((r) => (
                <option key={r} value={r}>
                  {SAFETY_REASON_LABEL[r]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Details" error={error ?? undefined} hint="What you noticed, when, and how much is affected." required>
          {(p) => <Textarea {...p} data-autofocus value={details} onChange={(e) => setDetails(e.target.value)} maxLength={1000} />}
        </Field>
      </div>
    </Dialog>
  );
}
