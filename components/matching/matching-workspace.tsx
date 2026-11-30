"use client";

import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  ArrowUp,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  Clock,
  FlaskConical,
  Info,
  Loader2,
  MapPin,
  Navigation,
  Package,
  Radar,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Thermometer,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/dashboard/page-header";
import { QuantityStepper } from "@/components/donations/claim-dialog";
import { AllocationBar } from "@/components/donations/inventory-parts";
import { Badge, ListingStatusBadge, ModeBadge, UrgencyBadge, VerificationBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Select } from "@/components/ui/field";
import { FoodArt } from "@/components/ui/food-art";
import { EmptyState, Panel, PanelHeader } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { CATEGORY_META, NGO_TYPE_LABEL, STORAGE_META, getUrgency } from "@/lib/constants";
import { useDemoState, useNow } from "@/lib/hooks";
import { donationOpen, getInventory, listingStatus } from "@/lib/inventory";
import { MAX_RADIUS_KM, weightsFor } from "@/lib/matching";
import { updateClaimStatus } from "@/lib/services/donations";
import { apiRequest } from "@/lib/services/http";
import { confirmMatch, getMatchCandidates } from "@/lib/services/ngos";
import type { Donation, DonationClaim, MatchResult } from "@/lib/types";
import { cn, expiryLabel, formatQuantity } from "@/lib/utils";
import { ExplanationList, FactorBreakdown, ScoreRing } from "./match-parts";

const SCAN_STEPS = ["Isolating the donation portion of the batch", "Checking food-category compatibility", "Estimating distance and collection time", "Comparing how much each NGO can accept", "Weighing urgency and ranking", "AI coordinator reviewing the shortlist"];

type Phase = "idle" | "loading" | "results" | "offered" | "confirmed";

/**
 * `requestedId` comes from the page's ?donation= search param, read on the
 * server. (A client-side useSearchParams inside <Suspense> left this page stuck
 * on its loading skeleton after a fresh sign-in.)
 */
export function MatchingWorkspace({ requestedId }: { requestedId?: string }) {
  const { ready, donations } = useDemoState();
  const now = useNow();

  const candidates = useMemo(
    () =>
      donations
        .filter((d) => donationOpen(d, now) && getInventory(d).donationAvailable > 0)
        .sort((a, b) => new Date(a.expiresAt).getTime() - new Date(b.expiresAt).getTime()),
    [donations, now],
  );
  const requested = requestedId ?? null;
  const requestedDonation = requested ? donations.find((d) => d.id === requested) : undefined;
  const initialId = requestedDonation && candidates.some((c) => c.id === requested) ? requested! : candidates[0]?.id;

  if (!ready) {
    return (
      <>
        <MatchingHeader />
        <div className="grid gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
          <div className="skeleton h-[520px] rounded-2xl" />
          <div className="skeleton h-[520px] rounded-2xl" />
        </div>
      </>
    );
  }

  if (!candidates.length) {
    return (
      <>
        <MatchingHeader />
        <Panel>
          <EmptyState
            icon={<Radar aria-hidden />}
            title="No donation portions waiting for an NGO"
            description="Every open donation allocation has been claimed. List a donate or split batch to try the coordinator."
            action={<ButtonLink href="/dashboard/donations/new">New listing</ButtonLink>}
          />
        </Panel>
      </>
    );
  }

  return (
    <>
      <MatchingHeader />
      <Workspace donations={candidates} initialId={initialId!} requested={requestedDonation} now={now} />
    </>
  );
}

function MatchingHeader() {
  const [ai, setAi] = useState<{ configured: boolean; model: string | null } | null>(null);
  useEffect(() => {
    let live = true;
    apiRequest<{ configured: boolean; model: string | null }>("/api/ai/matches").then((r) => {
      if (live && r.ok) setAi(r.data);
    });
    return () => {
      live = false;
    };
  }, []);
  return (
    <PageHeader
      eyebrow={
        ai?.configured ? (
          <Badge className="bg-forest text-lime ring-forest">
            <BrainCircuit aria-hidden /> Live AI · {ai.model} + transparent scoring
          </Badge>
        ) : (
          <Badge className="bg-lime text-forest ring-emerald/20">
            <FlaskConical aria-hidden /> Scoring engine · add GEMINI_API_KEY for live AI
          </Badge>
        )
      }
      title="AI Rescue Coordinator"
      description="Recommends NGOs for the donation portion of a batch — never the sale portion. A transparent weighted score decides who is eligible; the AI model reviews the shortlist, refines the order and explains every recommendation."
    />
  );
}

function Workspace({ donations, initialId, requested, now }: { donations: Donation[]; initialId: string; requested?: Donation; now: number }) {
  const [notice] = useState(() => (requested && requested.id !== initialId ? requested : null));
  const router = useRouter();
  const toast = useToast();
  const [donationId, setDonationId] = useState(initialId);
  const [phase, setPhase] = useState<Phase>("idle");
  const [step, setStep] = useState(0);
  const [result, setResult] = useState<MatchResult | null>(null);
  const [selectedNgo, setSelectedNgo] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmedDonation, setConfirmedDonation] = useState<Donation | null>(null);
  const [offerQty, setOfferQty] = useState(0);
  const [offer, setOffer] = useState<DonationClaim | null>(null);
  const [responding, setResponding] = useState<"accepted" | "declined" | null>(null);
  const [declinedName, setDeclinedName] = useState<string | null>(null);

  const { donations: allDonations, backend } = useDemoState();
  /** With real accounts only the NGO can answer an offer, from its own panel. */
  const liveAccounts = backend === "supabase";
  const donation = donations.find((d) => d.id === donationId) ?? allDonations.find((d) => d.id === donationId) ?? donations[0];
  const urgency = getUrgency(donation.expiresAt, now);
  const weights = weightsFor(urgency);
  const selected = result?.candidates.find((c) => c.ngo.id === selectedNgo) ?? null;
  const inv = getInventory(donation);
  const maxOffer = selected ? Math.min(selected.acceptableQuantity, result?.quantity ?? 0) : 0;
  const choose = (id: string, list = result) => {
    const c = list?.candidates.find((x) => x.ngo.id === id);
    setSelectedNgo(id);
    setExpanded(id);
    setOfferQty(c ? Math.min(c.acceptableQuantity, list?.quantity ?? 0) : 0);
  };

  useEffect(() => {
    if (phase !== "loading") return;
    const timer = window.setInterval(() => setStep((s) => Math.min(s + 1, SCAN_STEPS.length - 1)), 260);
    return () => window.clearInterval(timer);
  }, [phase]);

  const selectDonation = (id: string) => {
    setDonationId(id);
    setPhase("idle");
    setResult(null);
    setSelectedNgo(null);
    setExpanded(null);
    setOffer(null);
    setDeclinedName(null);
    router.replace(`/dashboard/matching?donation=${id}`, { scroll: false });
  };

  const findMatch = async () => {
    setPhase("loading");
    setStep(0);
    setSelectedNgo(null);
    const res = await getMatchCandidates(donation.id);
    if (!res.ok) {
      setPhase("idle");
      toast({ title: "Matching failed", description: res.error, variant: "error" });
      return;
    }
    setResult(res.data);
    const best = res.data.candidates.find((c) => c.eligible);
    if (best) choose(best.ngo.id, res.data);
    else {
      setSelectedNgo(null);
      setExpanded(null);
    }
    setOffer(null);
    setPhase("results");
  };

  const confirm = async () => {
    if (!selected) return;
    setSaving(true);
    const res = await confirmMatch(donation.id, selected.ngo.id, offerQty, selected.score);
    setSaving(false);
    setConfirming(false);
    if (!res.ok) {
      toast({ title: "Couldn't send offer", description: res.error, variant: "error" });
      return;
    }
    setConfirmedDonation(res.data);
    setOffer(res.data.claims[res.data.claims.length - 1]);
    setDeclinedName(null);
    setPhase("offered");
    toast({
      title: "Offer sent",
      description: `${formatQuantity(offerQty, donation.unit)} offered to ${selected.ngo.name}. Waiting for them to accept or decline.`,
      action: { label: "View batch", href: `/dashboard/donations/${donation.id}` },
    });
  };

  // Live mode: follow the NGO's answer as it arrives through live sync.
  const liveOfferStatus = offer
    ? allDonations.find((d) => d.id === donation.id)?.claims.find((c) => c.id === offer.id)?.status
    : undefined;
  useEffect(() => {
    if (phase !== "offered" || !offer || !selected || !liveOfferStatus || liveOfferStatus === "offered") return;
    const live = allDonations.find((d) => d.id === donation.id);
    /* eslint-disable react-hooks/set-state-in-effect -- reacting to the NGO's answer from live sync */
    if (live) setConfirmedDonation(live);
    if (liveOfferStatus === "declined") {
      setDeclinedName(selected.ngo.name);
      setOffer(null);
      setPhase("results");
      toast({ title: "Offer declined", description: `${selected.ngo.name} declined. ${formatQuantity(offer.quantity, donation.unit)} returned to the donation pool.`, variant: "info" });
    } else if (liveOfferStatus !== "released") {
      setPhase("confirmed");
      toast({ title: "Offer accepted", description: `${selected.ngo.name} will collect ${formatQuantity(offer.quantity, donation.unit)} free of charge.`, variant: "success" });
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [liveOfferStatus, phase, offer, selected, allDonations, donation.id, donation.unit, toast]);

  /** Demo mode only: respond on the NGO's behalf. */
  const respond = async (to: "accepted" | "declined") => {
    if (!offer || !selected) return;
    setResponding(to);
    const res = await updateClaimStatus(donation.id, offer.id, to);
    setResponding(null);
    if (!res.ok) {
      toast({ title: "Action not allowed", description: res.error, variant: "error" });
      return;
    }
    setConfirmedDonation(res.data);
    if (to === "accepted") {
      setPhase("confirmed");
      toast({ title: "Offer accepted", description: `${selected.ngo.name} will collect ${formatQuantity(offer.quantity, donation.unit)} free of charge.`, variant: "success" });
    } else {
      setDeclinedName(selected.ngo.name);
      setOffer(null);
      setPhase("results");
      toast({ title: "Offer declined", description: `${formatQuantity(offer.quantity, donation.unit)} returned to the donation pool.`, variant: "info" });
    }
  };

  return (
    <>
    {notice && (
      <div className="mb-5 flex items-center gap-3 rounded-xl border border-line bg-white px-4 py-3 text-sm text-muted">
        <Info className="size-4 shrink-0 text-emerald" aria-hidden />
        <span>
          <span className="font-semibold text-ink">{notice.title}</span> has no open donation portion ({listingStatus(notice, now).replace("_", " ")}), so the
          most urgent open donation portion is selected instead.
        </span>
      </div>
    )}
    <div className="grid gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
      {/* Left: donation + weights */}
      <div className="space-y-6 xl:sticky xl:top-24 xl:self-start">
        <Panel className="overflow-hidden">
          <div className="border-b border-line p-5">
            <label htmlFor="match-donation" className="text-sm font-bold">
              Batch to match
            </label>
            <p className="mb-3 text-xs text-muted">Batches with an open donation portion, soonest deadline first</p>
            <Select id="match-donation" value={donation.id} onChange={(e) => selectDonation(e.target.value)} disabled={phase === "loading"}>
              {donations.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title} — {getInventory(d).donationAvailable} for donation, {expiryLabel(d.expiresAt, now).toLowerCase()}
                </option>
              ))}
              {!donations.some((d) => d.id === donation.id) && <option value={donation.id}>{donation.title}</option>}
            </Select>
          </div>
          <FoodArt category={donation.category} image={donation.image} alt={donation.title} className="h-36 w-full" />
          <div className="p-5">
            <div className="flex flex-wrap items-center gap-2">
              <ModeBadge mode={donation.mode} />
              <ListingStatusBadge status={listingStatus(donation, now)} />
              {(urgency === "critical" || urgency === "high") && <UrgencyBadge urgency={urgency} />}
            </div>
            <Link href={`/dashboard/donations/${donation.id}`} className="mt-2 block text-lg font-bold leading-snug hover:text-emerald">
              {donation.title}
            </Link>
            <p className="text-[13px] text-muted">{donation.donor.name}</p>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-[13px]">
              <Spec icon={<Package aria-hidden />} label="Donation portion" value={`${formatQuantity(inv.donationAvailable, donation.unit)} open`} />
              <Spec icon={<Clock aria-hidden />} label="Expiry" value={expiryLabel(donation.expiresAt, now)} />
              <Spec icon={<Thermometer aria-hidden />} label="Storage" value={STORAGE_META[donation.storage].label} />
              <Spec icon={<MapPin aria-hidden />} label="Pickup" value={donation.pickup.area} />
            </dl>
            <div className="mt-4 rounded-xl bg-ivory p-3.5">
              <AllocationBar donation={donation} />
              <p className="mt-2 text-xs leading-relaxed text-muted">
                {donation.mode === "split" ? (
                  <>
                    Batch of {donation.quantity}: <span className="font-semibold text-ink">{donation.saleQuantity} on sale</span> (excluded) and{" "}
                    <span className="font-semibold text-ink">{donation.donationQuantity} for donation</span>, of which {inv.donationAvailable} are still open.
                  </>
                ) : (
                  <>
                    Donation allocation of {donation.donationQuantity}; {inv.donationAvailable} still open, {inv.donationCommitted} already committed.
                  </>
                )}{" "}
                NGOs are matched against the open {inv.donationAvailable}, not the whole batch.
              </p>
            </div>
          </div>
        </Panel>

        <Panel>
          <PanelHeader title="How scores are calculated" description={urgency === "critical" || urgency === "high" ? "Urgent donation — distance and speed weigh more" : "Standard weighting"} />
          <ul className="space-y-2.5 p-5 text-[13px]">
            {[
              ["Food compatibility", weights.category, "Accepts the category; cold storage if needed"],
              ["Capacity", weights.capacity, "How much of the donation portion they can accept today"],
              ["Distance", weights.distance, `Straight-line, 0 pts beyond ${MAX_RADIUS_KM} km`],
              ["Urgency fit", weights.urgency, "Can they collect within the safe collection time?"],
            ].map(([label, w, hint]) => (
              <li key={label as string} className="flex items-start gap-3">
                <span className="mt-0.5 w-10 shrink-0 rounded-md bg-sand py-0.5 text-center text-xs font-bold text-forest tabular">{Math.round((w as number) * 100)}%</span>
                <span>
                  <span className="font-semibold text-ink">{label}</span>
                  <span className="block text-xs text-muted">{hint}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="border-t border-line px-5 py-3 text-xs leading-relaxed text-muted">
            The formula decides eligibility and scores. The AI model (Gemini) may only re-order eligible NGOs and explain why — it can never make an ineligible NGO eligible. If the AI is unavailable, the formula ranking is used. Distances and ETAs are illustrative.
          </p>
        </Panel>
      </div>

      {/* Right: results */}
      <div className="min-w-0 space-y-6">
        <Panel className="relative overflow-hidden">
          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div>
              <h2 className="text-[15px] font-bold">Candidate organizations</h2>
              <p className="text-[13px] text-muted">
                {phase === "results" || phase === "confirmed" || phase === "offered"
                  ? `${result?.candidates.filter((c) => c.eligible).length} of ${result?.candidates.length} organizations are eligible for ${formatQuantity(result?.quantity ?? 0, donation.unit)}`
                  : `Rank every organization against the ${formatQuantity(inv.donationAvailable, donation.unit)} open for donation.`}
              </p>
            </div>
            {(phase === "idle" || phase === "loading" || phase === "results") && (
              <Button size="lg" onClick={findMatch} loading={phase === "loading"} variant={phase === "results" ? "secondary" : "primary"}>
                {phase === "results" ? (
                  <>
                    <RefreshCw aria-hidden /> Re-run match
                  </>
                ) : phase === "loading" ? (
                  "Matching…"
                ) : (
                  <>
                    <Sparkles aria-hidden /> Find Best Match
                  </>
                )}
              </Button>
            )}
          </div>

          {(phase === "results" || phase === "confirmed" || phase === "offered") && result && <AiSummary result={result} />}

          <div className="border-t border-line">
            <AnimatePresence mode="wait">
              {phase === "idle" && (
                <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center px-6 py-16 text-center">
                  <RadarArt />
                  <p className="mt-6 font-semibold">Ready to match {formatQuantity(inv.donationAvailable, donation.unit)} of {donation.title.toLowerCase()}</p>
                  <p className="mt-1 max-w-sm text-sm text-muted">We&apos;ll score each organization on category fit, capacity, distance and urgency, and explain the result.</p>
                </motion.div>
              )}
              {phase === "loading" && (
                <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center px-6 py-16" aria-live="polite">
                  <RadarArt scanning />
                  <ul className="mt-8 w-full max-w-xs space-y-2.5">
                    {SCAN_STEPS.map((s, i) => (
                      <li key={s} className={cn("flex items-center gap-2.5 text-sm transition-colors", i <= step ? "text-ink" : "text-subtle")}>
                        {i < step ? (
                          <CheckCircle2 className="size-4 text-emerald" aria-hidden />
                        ) : i === step ? (
                          <Loader2 className="size-4 animate-spin text-emerald" aria-hidden />
                        ) : (
                          <span className="size-4 rounded-full border border-line-strong" aria-hidden />
                        )}
                        {s}
                      </li>
                    ))}
                  </ul>
                </motion.div>
              )}
              {(phase === "results" || phase === "confirmed" || phase === "offered") && result && (
                <motion.ol key="results" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="divide-y divide-line" aria-label="Ranked organizations">
                  {result.candidates.map((c, i) => {
                    const isSelected = selectedNgo === c.ngo.id;
                    const isOpen = expanded === c.ngo.id;
                    return (
                      <motion.li
                        key={c.ngo.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.05 }}
                        className={cn("relative transition-colors", isSelected && "bg-lime-soft/40")}
                      >
                        {isSelected && <span className="absolute inset-y-0 left-0 w-1 bg-emerald" aria-hidden />}
                        <div className="flex items-center gap-3 px-4 py-4 sm:gap-4 sm:px-6">
                          <span className="hidden w-5 text-center font-display text-sm font-bold text-subtle tabular sm:block">{i + 1}</span>
                          <ScoreRing score={c.score} muted={!c.eligible} />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className={cn("truncate font-semibold", !c.eligible && "text-muted")}>{c.ngo.name}</p>
                              {i === 0 && c.eligible && (
                                <Badge className="bg-forest text-lime ring-forest">
                                  <Sparkles aria-hidden /> Best match
                                </Badge>
                              )}
                              {!c.eligible && <Badge className="bg-stone-100 text-stone-600 ring-stone-400/20">Not eligible</Badge>}
                              {c.ai && c.ai.formulaRank > i + 1 && (
                                <Badge className="bg-lime-soft text-forest ring-emerald/20">
                                  <ArrowUp aria-hidden /> AI moved up from #{c.ai.formulaRank}
                                </Badge>
                              )}
                            </div>
                            {c.ai ? (
                              <p className="mt-0.5 line-clamp-2 text-[13px] text-ink">
                                <BrainCircuit className="mr-1 inline size-3.5 -translate-y-px text-emerald" aria-label="AI rationale" />
                                {c.ai.rationale}
                              </p>
                            ) : (
                              <p className="mt-0.5 line-clamp-1 text-[13px] text-muted">{c.explanation.summary}</p>
                            )}
                            <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
                              <span className="inline-flex items-center gap-1"><Navigation className="size-3" aria-hidden /> {c.distanceKm} km</span>
                              <span className="inline-flex items-center gap-1"><Clock className="size-3" aria-hidden /> ETA ~{c.etaMinutes} min</span>
                              <span className="inline-flex items-center gap-1"><Package className="size-3" aria-hidden /> Can take {c.acceptableQuantity} of {result.quantity}</span>
                            </div>
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-2 sm:flex-row sm:items-center">
                            {phase === "results" && (
                              <button
                                type="button"
                                disabled={!c.eligible}
                                onClick={() => choose(c.ngo.id)}
                                aria-pressed={isSelected}
                                className={cn(
                                  "h-8 rounded-lg px-3 text-[13px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-40",
                                  isSelected ? "bg-forest text-white" : "border border-line-strong bg-white text-ink hover:bg-ivory",
                                )}
                              >
                                {isSelected ? "Selected" : "Select"}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setExpanded(isOpen ? null : c.ngo.id)}
                              aria-expanded={isOpen}
                              aria-label={`${isOpen ? "Hide" : "Show"} score breakdown for ${c.ngo.name}`}
                              className="grid size-8 place-items-center rounded-lg text-subtle transition hover:bg-sand hover:text-ink"
                            >
                              <ChevronDown className={cn("size-4 transition-transform", isOpen && "rotate-180")} aria-hidden />
                            </button>
                          </div>
                        </div>
                        <AnimatePresence initial={false}>
                          {isOpen && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: "auto", opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
                              className="overflow-hidden"
                            >
                              <div className="grid gap-6 px-4 pb-6 sm:px-6 sm:pl-[88px] lg:grid-cols-2">
                                <FactorBreakdown candidate={c} />
                                <div className="space-y-4">
                                  <ExplanationList candidate={c} />
                                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                                    <VerificationBadge status={c.ngo.verification.status} />
                                    {NGO_TYPE_LABEL[c.ngo.type]} · {c.ngo.area}
                                  </div>
                                </div>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </motion.li>
                    );
                  })}
                </motion.ol>
              )}
            </AnimatePresence>
          </div>
        </Panel>

        {phase === "results" && declinedName && (
          <div className="flex flex-col gap-3 rounded-2xl border border-warning/40 bg-warning-soft/60 p-4 text-sm sm:flex-row sm:items-center">
            <XCircle className="size-5 shrink-0 text-warning-ink" aria-hidden />
            <p className="flex-1 text-warning-ink">
              <span className="font-semibold">{declinedName} declined.</span> The quantity is back in the donation pool. Re-rank to recommend the next eligible NGO.
            </p>
            <Button variant="secondary" onClick={findMatch}>
              <RefreshCw aria-hidden /> Recommend another NGO
            </Button>
          </div>
        )}

        {phase === "results" && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="sticky bottom-4 z-10">
            <div className="flex flex-col gap-4 rounded-2xl bg-forest p-5 text-white shadow-lift sm:flex-row sm:items-center sm:justify-between">
              {selected ? (
                <div className="flex items-center gap-3">
                  <span className="grid size-11 place-items-center rounded-xl text-sm font-bold text-white ring-2 ring-white/20" style={{ backgroundColor: selected.ngo.accent }} aria-hidden>
                    {selected.ngo.initials}
                  </span>
                  <div>
                    <p className="text-xs text-white/60">
                      Selected match · score {selected.score}
                      {result?.engine === "ai-refined" && selected.ngo.id === result.candidates[0]?.ngo.id && " · AI pick"}
                    </p>
                    <p className="font-semibold">{selected.ngo.name}</p>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-white/75">No eligible organization was found. Try another donation or adjust capacity.</p>
              )}
              <div className="flex flex-wrap items-center gap-3">
                {selected && maxOffer > 0 && (
                  <div className="flex items-center gap-2 text-xs text-white/70">
                    Offer
                    <QuantityStepper value={offerQty} min={1} max={maxOffer} onChange={setOfferQty} label="Offer quantity" />
                    of {result?.quantity}
                  </div>
                )}
                <Button variant="lime" size="lg" disabled={!selected || offerQty < 1 || offerQty > maxOffer} onClick={() => setConfirming(true)}>
                  Send offer <ArrowRight aria-hidden />
                </Button>
              </div>
            </div>
          </motion.div>
        )}

        {phase === "offered" && offer && selected && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <Panel className="flex flex-col items-start gap-4 border-warning/40 bg-warning-soft/40 p-6 sm:flex-row sm:items-center">
              <span className="grid size-12 shrink-0 place-items-center rounded-full bg-warning-soft text-warning-ink">
                <Clock className="size-6" aria-hidden />
              </span>
              <div className="flex-1">
                <p className="font-bold">
                  Offer sent — waiting for {selected.ngo.name} to respond
                </p>
                <p className="mt-0.5 text-sm text-muted">
                  {liveAccounts
                    ? `${formatQuantity(offer.quantity, donation.unit)} are held for them. They accept or decline from their NGO panel; this page updates as soon as they do.`
                    : `${formatQuantity(offer.quantity, donation.unit)} are held for them. In the demo you can respond on their behalf here, from NGO Donations, or on the batch page.`}
                </p>
              </div>
              {!liveAccounts && (
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => respond("declined")} loading={responding === "declined"} disabled={responding !== null}>
                  NGO declines
                </Button>
                <Button onClick={() => respond("accepted")} loading={responding === "accepted"} disabled={responding !== null}>
                  NGO accepts
                </Button>
              </div>
              )}
            </Panel>
          </motion.div>
        )}

        {phase === "confirmed" && confirmedDonation && selected && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <Panel className="flex flex-col items-start gap-4 border-emerald/30 bg-lime-soft/50 p-6 sm:flex-row sm:items-center">
              <span className="grid size-12 shrink-0 place-items-center rounded-full bg-lime text-forest">
                <CheckCircle2 className="size-6" aria-hidden />
              </span>
              <div className="flex-1">
                <p className="font-bold">Accepted — {selected.ngo.name} will collect {offer ? formatQuantity(offer.quantity, donation.unit) : "this donation"}</p>
                <p className="mt-0.5 text-sm text-muted">
                  Free of charge. Not complete until the NGO confirms pickup and receipt.
                  {getInventory(confirmedDonation).donationAvailable > 0 && ` ${getInventory(confirmedDonation).donationAvailable} still open for another NGO.`}
                </p>
              </div>
              <div className="flex gap-2">
                <ButtonLink href={`/dashboard/donations/${confirmedDonation.id}`}>View batch</ButtonLink>
                {getInventory(confirmedDonation).donationAvailable > 0 ? (
                  <Button variant="secondary" onClick={findMatch}>
                    Match remaining
                  </Button>
                ) : donations.some((d) => d.id !== confirmedDonation.id) && (
                  <Button variant="secondary" onClick={() => selectDonation(donations.find((d) => d.id !== confirmedDonation.id)!.id)}>
                    Match next
                  </Button>
                )}
              </div>
            </Panel>
          </motion.div>
        )}
      </div>

      {selected && (
        <ConfirmDialog
          open={confirming}
          onClose={() => setConfirming(false)}
          onConfirm={confirm}
          loading={saving}
          title="Send this offer?"
          description={
            <>
              <span className="font-semibold text-ink">{selected.ngo.name}</span> will be offered{" "}
              <span className="font-semibold text-ink">{formatQuantity(offerQty, donation.unit)}</span> of {donation.title} ({CATEGORY_META[donation.category].label.toLowerCase()}) free of charge.
              The quantity is held until they accept or decline.
            </>
          }
          confirmLabel="Send offer"
          icon={
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-lime text-forest">
              <Sparkles className="size-5" aria-hidden />
            </span>
          }
        />
      )}
    </div>
    </>
  );
}

function AiSummary({ result }: { result: MatchResult }) {
  if (result.engine === "ai-refined" && result.ai) {
    return (
      <div className="border-t border-line bg-gradient-to-br from-lime-soft/60 to-white px-5 py-4 sm:px-6">
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-forest text-lime">
            <BrainCircuit className="size-4" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wide text-emerald">
              AI recommendation
              <span className="rounded-md bg-white px-1.5 py-0.5 font-mono text-[10px] normal-case tracking-normal text-muted ring-1 ring-line">{result.ai.model}</span>
              {result.ai.reordered && <span className="font-normal normal-case tracking-normal text-muted">· refined the formula order</span>}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-ink">{result.ai.headline}</p>
            {result.ai.pickupTips.length > 0 && (
              <ul className="mt-2.5 space-y-1">
                {result.ai.pickupTips.map((tip) => (
                  <li key={tip} className="flex items-start gap-2 text-[13px] text-muted">
                    <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-emerald" aria-hidden />
                    {tip}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    );
  }
  if (!result.aiFallbackReason) return null;
  return (
    <div className="flex items-center gap-2 border-t border-line bg-ivory px-5 py-2.5 text-xs text-muted sm:px-6">
      <Info className="size-3.5 shrink-0 text-subtle" aria-hidden />
      {result.aiFallbackReason}
    </div>
  );
}

function Spec({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div>
      <dt className="flex items-center gap-1 text-xs text-muted [&_svg]:size-3.5">
        {icon}
        {label}
      </dt>
      <dd className="mt-0.5 font-medium text-ink">{value}</dd>
    </div>
  );
}

function RadarArt({ scanning }: { scanning?: boolean }) {
  return (
    <div className="relative size-36" aria-hidden>
      <div className="absolute inset-0 rounded-full border border-line" />
      <div className="absolute inset-5 rounded-full border border-line" />
      <div className="absolute inset-10 rounded-full border border-line" />
      {scanning && (
        <div className="absolute inset-0 animate-spin rounded-full [animation-duration:1.6s] [background:conic-gradient(from_0deg,transparent_0deg,rgb(22_132_91/0.22)_60deg,transparent_61deg)]" />
      )}
      <span className="absolute left-[22%] top-[30%] size-2.5 rounded-full bg-emerald/70" />
      <span className="absolute right-[18%] top-[44%] size-2 rounded-full bg-forest/50" />
      <span className="absolute bottom-[20%] left-[40%] size-2 rounded-full bg-warning/70" />
      <span className="absolute inset-0 m-auto grid size-12 place-items-center rounded-2xl bg-forest text-lime shadow-lift">
        <Sparkles className="size-5" />
      </span>
    </div>
  );
}
