"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, CheckCircle2, Clock, FilePen, HandHeart, Info, MapPin, Package, PackageSearch, Plus, ShieldCheck, ShoppingBag, Sparkles, Store, Timer } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { PageHeader } from "@/components/dashboard/page-header";
import { DemoBadge, ListingStatusBadge, MODE_ICON, ModeBadge, UrgencyBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { FoodArt } from "@/components/ui/food-art";
import { EmptyState, Panel, Skeleton } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import {
  CATEGORY_META,
  CHANNEL_COLORS,
  CURRENCY,
  FOOD_CATEGORIES,
  LISTING_MODES,
  MODE_META,
  MODE_TONE,
  QUANTITY_UNITS,
  STORAGE_META,
  STORAGE_OPTIONS,
  UNIT_META,
  getUrgency,
} from "@/lib/constants";
import { useDemoState } from "@/lib/hooks";
import { discountPercent } from "@/lib/inventory";
import { LAHORE_AREA_NAMES } from "@/lib/locations";
import { createDonation, updateDraft } from "@/lib/services/donations";
import type { Donation, FoodCategory, ListingMode, QuantityUnit, StorageRequirement } from "@/lib/types";
import { cn, expiryLabel, formatMoney, formatQuantity, toMeals } from "@/lib/utils";
import { type DonationFormErrors, type DonationFormValues, resolveAllocation, validateDonationForm } from "@/lib/validation";
import { QuantityStepper } from "./claim-dialog";
import { ImageUpload } from "./image-upload";

function toLocalInput(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function isoToLocalInput(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : toLocalInput(d);
}

const FIELD_ORDER: (keyof DonationFormValues)[] = [
  "mode",
  "title",
  "category",
  "description",
  "quantity",
  "unit",
  "saleQuantity",
  "donationQuantity",
  "originalPrice",
  "discountedPrice",
  "pickupDeadline",
  "preparedAt",
  "expiresAt",
  "storage",
  "safetyDeclared",
  "address",
  "area",
  "instructions",
  "contactName",
  "contactPhone",
  "contactEmail",
];

export function DonationFormPage({ draftId }: { draftId?: string }) {
  const { ready, donations } = useDemoState();
  const [formKey, setFormKey] = useState(0);
  if (!ready) return <FormSkeleton />;

  if (draftId) {
    const editing = donations.find((d) => d.id === draftId);
    if (!editing) {
      return (
        <Panel className="mx-auto max-w-xl">
          <EmptyState
            icon={<PackageSearch aria-hidden />}
            title="Draft not found"
            description={`We couldn't find a draft with reference “${draftId}”.`}
            action={
              <ButtonLink href="/dashboard/my-donations" variant="secondary">
                <ArrowLeft aria-hidden /> Back to listings
              </ButtonLink>
            }
          />
        </Panel>
      );
    }
    if (!editing.draft || editing.cancelledAt) {
      return (
        <Panel className="mx-auto max-w-xl">
          <EmptyState
            icon={<PackageSearch aria-hidden />}
            title="This listing cannot be edited"
            description="Only active draft listings can be modified before publishing."
            action={
              <ButtonLink href={`/dashboard/donations/${editing.id}`} variant="secondary">
                <ArrowLeft aria-hidden /> View listing
              </ButtonLink>
            }
          />
        </Panel>
      );
    }
    return <DonationForm key={`${editing.id}-${formKey}`} editing={editing} onReset={() => setFormKey((k) => k + 1)} />;
  }

  return <DonationForm key={formKey} onReset={() => setFormKey((k) => k + 1)} />;
}

function DonationForm({ editing, onReset }: { editing?: Donation; onReset: () => void }) {
  const { profile, backend } = useDemoState();
  const toast = useToast();
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<DonationFormValues>(() =>
    editing
      ? {
          mode: editing.mode,
          title: editing.title,
          category: editing.category,
          description: editing.description,
          quantity: String(editing.quantity),
          saleQuantity: editing.saleQuantity ? String(editing.saleQuantity) : "",
          donationQuantity: editing.donationQuantity ? String(editing.donationQuantity) : "",
          unit: editing.unit,
          originalPrice: editing.pricing ? String(editing.pricing.originalPrice) : "",
          discountedPrice: editing.pricing ? String(editing.pricing.discountedPrice) : "",
          pickupDeadline: isoToLocalInput(editing.pricing?.pickupDeadline) || toLocalInput(new Date(Date.now() + 2 * 36e5)),
          safetyDeclared: Boolean(editing.safetyDeclaredAt),
          preparedAt: isoToLocalInput(editing.preparedAt),
          expiresAt: isoToLocalInput(editing.expiresAt) || toLocalInput(new Date(Date.now() + 4 * 36e5)),
          storage: editing.storage,
          address: editing.pickup.address,
          area: editing.pickup.area,
          instructions: editing.pickup.instructions ?? "",
          contactName: editing.donor.contactName,
          contactPhone: editing.donor.contactPhone,
          contactEmail: editing.donor.contactEmail ?? "",
        }
      : {
          mode: "split",
          title: "",
          category: "prepared_meals",
          description: "",
          quantity: "",
          saleQuantity: "",
          donationQuantity: "",
          unit: "portions",
          originalPrice: "",
          discountedPrice: "",
          pickupDeadline: toLocalInput(new Date(Date.now() + 2 * 36e5)),
          safetyDeclared: false,
          preparedAt: "",
          expiresAt: toLocalInput(new Date(Date.now() + 4 * 36e5)),
          storage: "refrigerated",
          address: profile.organization.address,
          area: profile.organization.area,
          instructions: "",
          contactName: profile.name,
          contactPhone: profile.phone,
          contactEmail: profile.email,
        },
  );
  const [image, setImage] = useState<string | undefined>(() => editing?.image);
  const [errors, setErrors] = useState<DonationFormErrors>({});
  const [attempted, setAttempted] = useState(false);
  const [submitting, setSubmitting] = useState<"list" | "draft" | null>(null);
  const [created, setCreated] = useState<Donation | null>(null);

  const update = (next: DonationFormValues) => {
    setValues(next);
    if (attempted) setErrors(validateDonationForm(next));
  };
  const set = <K extends keyof DonationFormValues>(key: K, value: DonationFormValues[K]) => update({ ...values, [key]: value });

  const { total, sale, donation } = resolveAllocation(values);
  const sells = values.mode !== "donate";
  const donates = values.mode !== "sell";
  const unallocated = Math.max(0, total - sale - donation);
  const over = values.mode === "split" && sale + donation > total && total > 0;

  /* Split allocation: changing the sale share rebalances donation to the remainder. */
  const setTotal = (raw: string) => {
    const t = /^\d+$/.test(raw.trim()) ? Number(raw) : 0;
    if (values.mode !== "split" || !t) return update({ ...values, quantity: raw });
    const s = Math.min(sale || Math.round(t * 0.6), t);
    update({ ...values, quantity: raw, saleQuantity: String(s), donationQuantity: String(t - s) });
  };
  const setSale = (s: number) => {
    const clamped = Math.max(0, Math.min(total, Math.round(s)));
    update({ ...values, saleQuantity: String(clamped), donationQuantity: String(Math.max(0, total - clamped)) });
  };
  const setDonation = (d: number) => {
    const clamped = Math.max(0, Math.min(total - sale, Math.round(d)));
    update({ ...values, donationQuantity: String(clamped) });
  };
  const setMode = (mode: ListingMode) => {
    const next = { ...values, mode };
    if (mode === "split" && total && !values.saleQuantity) {
      const s = Math.round(total * 0.6);
      next.saleQuantity = String(s);
      next.donationQuantity = String(total - s);
    }
    update(next);
  };

  const submit = async (draft: boolean) => {
    setAttempted(true);
    const found = validateDonationForm(values, { draft });
    setErrors(found);
    const firstKey = FIELD_ORDER.find((k) => found[k]);
    if (firstKey) {
      formRef.current?.querySelector<HTMLElement>(`[name="${firstKey}"]`)?.focus();
      toast({ title: "Check the highlighted fields", description: `${Object.keys(found).length} field(s) need attention.`, variant: "error" });
      return;
    }
    setSubmitting(draft ? "draft" : "list");
    const payload = {
      title: values.title,
      category: values.category as FoodCategory,
      description: values.description,
      mode: values.mode as ListingMode,
      quantity: total,
      saleQuantity: sale,
      donationQuantity: donation,
      unit: values.unit as QuantityUnit,
      originalPrice: sells ? Number(values.originalPrice) : undefined,
      discountedPrice: sells ? Number(values.discountedPrice) : undefined,
      pickupDeadline: sells ? new Date(values.pickupDeadline).toISOString() : undefined,
      safetyDeclared: donates ? values.safetyDeclared : undefined,
      draft,
      preparedAt: values.preparedAt ? new Date(values.preparedAt).toISOString() : undefined,
      expiresAt: new Date(values.expiresAt).toISOString(),
      storage: values.storage as StorageRequirement,
      address: values.address,
      area: values.area,
      instructions: values.instructions,
      contactName: values.contactName,
      contactPhone: values.contactPhone,
      contactEmail: values.contactEmail,
      image,
    };
    const result = editing ? await updateDraft(editing.id, payload) : await createDonation(payload);
    setSubmitting(null);
    if (!result.ok) {
      toast({ title: editing ? "Couldn't update draft" : "Couldn't create listing", description: result.error, variant: "error" });
      return;
    }
    setCreated(result.data);
    window.scrollTo({ top: 0, behavior: "smooth" });
    toast({
      title: draft ? (editing ? "Draft updated" : "Draft saved") : "Listing published",
      description: draft
        ? `${result.data.title} is saved as a draft.`
        : `${result.data.title} is now live.`,
      action: { label: "View listing", href: `/dashboard/donations/${result.data.id}` },
    });
  };

  if (created) return <SuccessState donation={created} isEdit={Boolean(editing)} isSupabase={backend === "supabase"} onAnother={onReset} />;

  const unit = values.unit as QuantityUnit;
  const meals = toMeals(total, unit);
  const original = Number(values.originalPrice) || 0;
  const discounted = Number(values.discountedPrice) || 0;
  const pct = discountPercent(original, discounted);
  const expiresIso = values.expiresAt && !Number.isNaN(new Date(values.expiresAt).getTime()) ? new Date(values.expiresAt).toISOString() : null;
  const unitWord = UNIT_META[unit].singular;
  let step = 1;

  return (
    <>
      <Link href={editing ? `/dashboard/donations/${editing.id}` : "/dashboard/my-donations"} className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden /> {editing ? "Back to draft" : "Back to listings"}
      </Link>
      <PageHeader
        eyebrow={<DemoBadge label={backend === "supabase" ? "Saved in Supabase DB" : "Saved locally in demo mode"} />}
        title={editing ? `Edit draft · ${editing.id}` : "List surplus food"}
        description="One batch, three options: sell it at a discount, donate it to NGOs, or split it between both from the same inventory."
      />

      <form ref={formRef} onSubmit={(e) => { e.preventDefault(); void submit(false); }} noValidate className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6">
          {/* Mode */}
          <FormSection step={step++} title="How do you want to handle this surplus?" description="You can change this until you publish.">
            <div role="radiogroup" aria-label="Listing mode" className="grid gap-3 sm:grid-cols-3">
              {LISTING_MODES.map((m) => {
                const active = values.mode === m;
                const Icon = MODE_ICON[m];
                return (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    name={m === "split" ? "mode" : undefined}
                    aria-checked={active}
                    onClick={() => setMode(m)}
                    className={cn(
                      "relative flex flex-col items-start gap-2 rounded-3xl border-2 p-5 text-left transition",
                      active ? cn("border-transparent text-white shadow-lift", MODE_TONE[m].solid) : "border-line bg-white hover:border-ink/20 hover:bg-ivory",
                    )}
                  >
                    <span className={cn("grid size-11 place-items-center rounded-full", active ? "bg-white " + MODE_TONE[m].text : cn(MODE_TONE[m].soft, MODE_TONE[m].text))}>
                      <Icon className="size-[18px]" aria-hidden />
                    </span>
                    <span className="font-display text-xl font-extrabold">{MODE_META[m].label}</span>
                    <span className={cn("text-[13px] leading-snug", active ? "text-white/85" : "text-muted")}>{MODE_META[m].description}</span>
                    {m === "split" && (
                      <span className={cn("absolute right-3 top-3 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide", active ? "bg-white text-coral-dark" : "bg-coral-soft text-coral-dark")}>
                        Hybrid
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </FormSection>

          <FormSection step={step++} title="Food details" description="What is the surplus?">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Food name" required error={errors.title} className="sm:col-span-2" hint="E.g. “Chicken biryani portions” or “Assorted pastries”.">
                {(p) => <Input {...p} name="title" value={values.title} onChange={(e) => set("title", e.target.value)} placeholder="Roasted vegetable lasagna" maxLength={80} />}
              </Field>
              <Field label="Food category" required error={errors.category}>
                {(p) => (
                  <Select {...p} name="category" value={values.category} onChange={(e) => set("category", e.target.value as FoodCategory)}>
                    {FOOD_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {CATEGORY_META[c].label}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Storage requirement" required error={errors.storage} hint={STORAGE_META[values.storage as StorageRequirement].description}>
                {(p) => (
                  <Select {...p} name="storage" value={values.storage} onChange={(e) => set("storage", e.target.value as StorageRequirement)}>
                    {STORAGE_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {STORAGE_META[s].label}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Description" required error={errors.description} className="sm:col-span-2" hint="Include allergens, packaging and anything customers or NGOs should know.">
                {(p) => (
                  <Textarea
                    {...p}
                    name="description"
                    value={values.description}
                    onChange={(e) => set("description", e.target.value)}
                    placeholder="Two full hotel pans, sealed and labelled. Vegetarian; contains dairy and gluten."
                    maxLength={500}
                  />
                )}
              </Field>
              <Field label="Food photo" optional className="sm:col-span-2">
                {(p) => <ImageUpload id={p.id} value={image} onChange={setImage} />}
              </Field>
            </div>
          </FormSection>

          <FormSection
            step={step++}
            title={values.mode === "split" ? "Quantity & allocation" : "Quantity"}
            description={values.mode === "split" ? "Divide one batch between discounted sale and donation." : values.mode === "sell" ? "How much is available for sale?" : "How much are you donating?"}
          >
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label={values.mode === "split" ? "Total surplus quantity" : values.mode === "sell" ? "Available sale quantity" : "Donation quantity"} required error={errors.quantity}>
                {(p) => <Input {...p} name="quantity" inputMode="numeric" value={values.quantity} onChange={(e) => setTotal(e.target.value)} placeholder="100" />}
              </Field>
              <Field label="Unit" required error={errors.unit} hint={total > 0 ? `≈ ${meals} meal-equivalents (estimate)` : "Prices are set per unit"}>
                {(p) => (
                  <Select {...p} name="unit" value={values.unit} onChange={(e) => set("unit", e.target.value as QuantityUnit)}>
                    {QUANTITY_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {UNIT_META[u].label}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            </div>

            {values.mode === "split" && (
              <div className="mt-6 rounded-xl border border-line bg-ivory/60 p-4 sm:p-5">
                {total > 0 ? (
                  <>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <AllocationControl
                        label="Sale quantity"
                        name="saleQuantity"
                        icon={<Store className="size-4" aria-hidden />}
                        color={CHANNEL_COLORS.sale}
                        value={sale}
                        max={total}
                        onChange={setSale}
                        error={errors.saleQuantity}
                        hint="Donation rebalances to the remainder"
                      />
                      <AllocationControl
                        label="Donation quantity"
                        name="donationQuantity"
                        icon={<HandHeart className="size-4" aria-hidden />}
                        color={CHANNEL_COLORS.donation}
                        value={donation}
                        max={Math.max(0, total - sale)}
                        onChange={setDonation}
                        error={errors.donationQuantity}
                        hint={`Up to ${Math.max(0, total - sale)} after the sale share`}
                      />
                    </div>
                    <label className="mt-5 block">
                      <span className="sr-only">Sale share of the batch</span>
                      <input
                        type="range"
                        min={0}
                        max={total}
                        value={Math.min(sale, total)}
                        onChange={(e) => setSale(Number(e.target.value))}
                        className="w-full accent-[#E9A23B]"
                        aria-valuetext={`${sale} for sale, ${total - sale} for donation`}
                      />
                    </label>
                    <div className="mt-2 flex h-3 overflow-hidden rounded-full bg-white ring-1 ring-line" role="img" aria-label={`Sale ${sale}, donation ${donation}, unallocated ${unallocated}`}>
                      <span className="transition-[width] duration-300" style={{ width: `${(Math.min(sale, total) / total) * 100}%`, backgroundColor: CHANNEL_COLORS.sale }} />
                      <span className="transition-[width] duration-300" style={{ width: `${(Math.min(donation, total) / total) * 100}%`, backgroundColor: CHANNEL_COLORS.donation }} />
                    </div>
                    <p className={cn("mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] tabular", over ? "font-semibold text-danger-ink" : "text-muted")} aria-live="polite">
                      <span>
                        Sale <span className="font-semibold text-ink">{sale}</span> ({total ? Math.round((sale / total) * 100) : 0}%)
                      </span>
                      <span>
                        Donation <span className="font-semibold text-ink">{donation}</span> ({total ? Math.round((donation / total) * 100) : 0}%)
                      </span>
                      <span>{over ? `Over by ${sale + donation - total}` : `Unallocated ${unallocated}`}</span>
                    </p>
                  </>
                ) : (
                  <p className="flex items-center gap-2 text-sm text-muted">
                    <Info className="size-4 text-emerald" aria-hidden /> Enter the total surplus quantity to split it between sale and donation.
                  </p>
                )}
              </div>
            )}
          </FormSection>

          {sells && (
            <FormSection step={step++} title="Discounted sale" description="Customers reserve portions in the marketplace and pay at pickup.">
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label={`Original price per ${unitWord} (${CURRENCY})`} required error={errors.originalPrice}>
                  {(p) => <Input {...p} name="originalPrice" inputMode="decimal" value={values.originalPrice} onChange={(e) => set("originalPrice", e.target.value)} placeholder="1200" />}
                </Field>
                <Field
                  label={`Discounted price per ${unitWord} (${CURRENCY})`}
                  required
                  error={errors.discountedPrice}
                  hint={pct > 0 ? `${pct}% discount applied automatically` : "Must be lower than the original price"}
                >
                  {(p) => <Input {...p} name="discountedPrice" inputMode="decimal" value={values.discountedPrice} onChange={(e) => set("discountedPrice", e.target.value)} placeholder="550" />}
                </Field>
                <Field label="Sale closes at" required error={errors.pickupDeadline} hint="Customers buy and collect straight away (within 45 min of ordering). Keep this window short — usually your closing time.">
                  {(p) => <Input {...p} name="pickupDeadline" type="datetime-local" value={values.pickupDeadline} onChange={(e) => set("pickupDeadline", e.target.value)} />}
                </Field>
                <div className="flex items-end">
                  <div className="w-full rounded-xl border border-line bg-ivory px-4 py-3">
                    <p className="text-xs text-muted">Sale value if every portion sells</p>
                    <p className="font-display text-lg font-extrabold tabular">{sale && discounted ? formatMoney(sale * discounted) : "—"}</p>
                    {pct > 0 && <p className="text-xs font-semibold text-emerald">−{pct}% for customers</p>}
                  </div>
                </div>
              </div>
            </FormSection>
          )}

          <FormSection step={step++} title={donates ? "Timing & donation safety" : "Timing"} description="When must the food be collected, and is it safe to donate?">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Prepared or available since" optional error={errors.preparedAt} hint="For cooked food, when it was prepared.">
                {(p) => <Input {...p} name="preparedAt" type="datetime-local" value={values.preparedAt} onChange={(e) => set("preparedAt", e.target.value)} />}
              </Field>
              <Field
                label="Safe collection deadline"
                required
                error={errors.expiresAt}
                hint={expiresIso && !errors.expiresAt ? expiryLabel(expiresIso) : "After this time the food must not be collected or eaten."}
              >
                {(p) => <Input {...p} name="expiresAt" type="datetime-local" value={values.expiresAt} onChange={(e) => set("expiresAt", e.target.value)} />}
              </Field>
              {donates && (
                <div className="sm:col-span-2">
                  <label
                    className={cn(
                      "flex cursor-pointer gap-3 rounded-xl border p-4 transition",
                      values.safetyDeclared ? "border-emerald/40 bg-lime-soft/40" : errors.safetyDeclared ? "border-danger bg-danger-soft/40" : "border-line-strong hover:border-ink/25",
                    )}
                  >
                    <input
                      type="checkbox"
                      name="safetyDeclared"
                      checked={values.safetyDeclared}
                      onChange={(e) => set("safetyDeclared", e.target.checked)}
                      className="mt-0.5 size-4 shrink-0 accent-[#16845B]"
                      aria-describedby="safety-text"
                    />
                    <span id="safety-text" className="text-[13px] leading-relaxed text-ink/85">
                      <span className="flex items-center gap-1.5 font-semibold text-ink">
                        <ShieldCheck className="size-4 text-emerald" aria-hidden /> Food handling &amp; safety declaration
                      </span>
                      I confirm this food has been prepared, stored and handled safely, is within its safe-to-eat window, is labelled with allergens, and is eligible for
                      donation. (Demo declaration — not a legal document.)
                    </span>
                  </label>
                  {errors.safetyDeclared && <p className="mt-1.5 text-[13px] font-medium text-danger-ink">{errors.safetyDeclared}</p>}
                </div>
              )}
            </div>
          </FormSection>

          <FormSection step={step++} title="Pickup & contact" description="Where should customers and NGOs collect it, and who should they ask for?">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Pickup address" required error={errors.address}>
                {(p) => <Input {...p} name="address" value={values.address} onChange={(e) => set("address", e.target.value)} placeholder="24-B MM Alam Road" autoComplete="street-address" />}
              </Field>
              <Field label="Neighborhood / area (Lahore)" required error={errors.area}>
                {(p) => (
                  <>
                    <Input {...p} name="area" list="lahore-areas" value={values.area} onChange={(e) => set("area", e.target.value)} placeholder="Gulberg III" />
                    <datalist id="lahore-areas">
                      {LAHORE_AREA_NAMES.map((name) => (
                        <option key={name} value={name} />
                      ))}
                    </datalist>
                  </>
                )}
              </Field>
              <Field label="Pickup instructions" optional error={errors.instructions} className="sm:col-span-2">
                {(p) => <Input {...p} name="instructions" value={values.instructions} onChange={(e) => set("instructions", e.target.value)} placeholder="Rear service door, ring the bell" maxLength={240} />}
              </Field>
              <Field label="Contact name" required error={errors.contactName}>
                {(p) => <Input {...p} name="contactName" value={values.contactName} onChange={(e) => set("contactName", e.target.value)} autoComplete="name" />}
              </Field>
              <Field label="Contact phone" required error={errors.contactPhone}>
                {(p) => <Input {...p} name="contactPhone" type="tel" value={values.contactPhone} onChange={(e) => set("contactPhone", e.target.value)} autoComplete="tel" />}
              </Field>
              <Field label="Contact email" optional error={errors.contactEmail} className="sm:col-span-2">
                {(p) => <Input {...p} name="contactEmail" type="email" value={values.contactEmail} onChange={(e) => set("contactEmail", e.target.value)} autoComplete="email" />}
              </Field>
            </div>
          </FormSection>

          <div className="sticky bottom-0 z-10 -mx-4 flex flex-col-reverse gap-2 border-t border-line bg-ivory/90 px-4 py-4 backdrop-blur sm:mx-0 sm:flex-row sm:justify-end sm:rounded-2xl sm:border sm:bg-white/90 sm:px-5">
            <ButtonLink href={editing ? `/dashboard/donations/${editing.id}` : "/dashboard/my-donations"} variant="ghost">
              Cancel
            </ButtonLink>
            <Button variant="secondary" onClick={() => void submit(true)} loading={submitting === "draft"} disabled={submitting === "list"}>
              <FilePen aria-hidden /> {editing ? "Save draft changes" : "Save draft"}
            </Button>
            <Button type="submit" loading={submitting === "list"} disabled={submitting === "draft"}>
              {submitting === "list" ? "Publishing…" : `Publish ${MODE_META[values.mode as ListingMode].label.toLowerCase()} listing`}
            </Button>
          </div>
        </div>

        <aside className="xl:sticky xl:top-24 xl:self-start">
          <Panel className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-3">
              <p className="text-sm font-bold">Live preview</p>
              <div className="flex gap-1.5">
                <ModeBadge mode={values.mode as ListingMode} />
                <ListingStatusBadge status="available" />
              </div>
            </div>
            <FoodArt category={values.category as FoodCategory} image={image} alt="Listing preview" className="h-36 w-full" />
            <div className="p-5">
              <p className="text-xs font-semibold text-emerald">{CATEGORY_META[values.category as FoodCategory].label}</p>
              <p className="mt-1 text-lg font-bold leading-snug">{values.title.trim() || "Untitled listing"}</p>
              <p className="mt-0.5 text-[13px] text-muted">{profile.organization.name}</p>
              {sells && original > 0 && discounted > 0 && discounted < original && (
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="font-display text-xl font-extrabold tabular">{formatMoney(discounted)}</span>
                  <s className="text-[13px] text-subtle tabular">{formatMoney(original)}</s>
                  <span className="rounded bg-lime px-1.5 py-0.5 text-[11px] font-bold text-forest">−{pct}%</span>
                </div>
              )}
              <dl className="mt-4 space-y-2.5 text-[13px]">
                <PreviewRow icon={<Package aria-hidden />} label="Total batch" value={total > 0 ? formatQuantity(total, unit) : "—"} />
                {sells && <PreviewRow icon={<ShoppingBag aria-hidden />} label="For sale" value={total > 0 ? formatQuantity(sale, unit) : "—"} />}
                {donates && <PreviewRow icon={<HandHeart aria-hidden />} label="For NGOs (free)" value={total > 0 ? formatQuantity(donation, unit) : "—"} />}
                <PreviewRow icon={<MapPin aria-hidden />} label="Pickup" value={values.area || "—"} />
                {sells && <PreviewRow icon={<Timer aria-hidden />} label="Customer pickup by" value={values.pickupDeadline ? expiryLabel(new Date(values.pickupDeadline).toISOString()).replace("Expires", "Closes") : "—"} />}
                <PreviewRow
                  icon={<Clock aria-hidden />}
                  label="Safe collection"
                  value={expiresIso ? expiryLabel(expiresIso) : "—"}
                  badge={expiresIso && ["critical", "high"].includes(getUrgency(expiresIso)) ? <UrgencyBadge urgency={getUrgency(expiresIso)} /> : null}
                />
              </dl>
              {values.mode === "split" && total > 0 && (
                <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-sand">
                  <span style={{ width: `${(Math.min(sale, total) / total) * 100}%`, backgroundColor: CHANNEL_COLORS.sale }} />
                  <span style={{ width: `${(Math.min(donation, total) / total) * 100}%`, backgroundColor: CHANNEL_COLORS.donation }} />
                </div>
              )}
            </div>
            <div className="flex gap-2.5 border-t border-line bg-ivory/70 px-5 py-4 text-xs leading-relaxed text-muted">
              <Info className="mt-0.5 size-3.5 shrink-0 text-emerald" aria-hidden />
              {backend === "supabase"
                ? "Saved in your Supabase PostgreSQL database. Customers pay at pickup — no online payments are processed."
                : "Demo mode: the listing is stored in this browser only. No data is sent to a server and no payments are processed."}
            </div>
          </Panel>
        </aside>
      </form>
    </>
  );
}

function AllocationControl({
  label,
  name,
  icon,
  color,
  value,
  max,
  onChange,
  error,
  hint,
}: {
  label: string;
  name: string;
  icon: React.ReactNode;
  color: string;
  value: number;
  max: number;
  onChange: (v: number) => void;
  error?: string;
  hint: string;
}) {
  return (
    <div className="rounded-lg border border-line bg-white p-3.5">
      <p className="flex items-center gap-1.5 text-sm font-semibold" style={{ color }}>
        {icon}
        <span className="text-ink">{label}</span>
      </p>
      <div className="mt-2.5 flex items-center justify-between gap-3">
        <QuantityStepper value={value} min={0} max={max} onChange={onChange} label={label} />
        <input type="hidden" name={name} value={value} />
      </div>
      {error ? <p className="mt-1.5 text-[13px] font-medium text-danger-ink">{error}</p> : <p className="mt-1.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}

function FormSection({ step, title, description, children }: { step: number; title: string; description: string; children: React.ReactNode }) {
  return (
    <Panel className="p-5 sm:p-7">
      <div className="mb-6 flex items-start gap-3.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-forest font-display text-sm font-bold text-lime">{step}</span>
        <div>
          <h2 className="text-base font-bold">{title}</h2>
          <p className="text-[13px] text-muted">{description}</p>
        </div>
      </div>
      {children}
    </Panel>
  );
}

function PreviewRow({ icon, label, value, badge }: { icon: React.ReactNode; label: string; value: string; badge?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="text-subtle [&_svg]:size-4">{icon}</span>
      <dt className="text-muted">{label}</dt>
      <dd className="ml-auto flex items-center gap-2 text-right font-medium text-ink">
        {badge}
        <span className="truncate">{value}</span>
      </dd>
    </div>
  );
}

function SuccessState({
  donation,
  isEdit,
  isSupabase,
  onAnother,
}: {
  donation: Donation;
  isEdit: boolean;
  isSupabase: boolean;
  onAnother: () => void;
}) {
  const draft = Boolean(donation.draft);
  return (
    <AnimatePresence>
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mx-auto max-w-2xl py-6">
        <Panel className="overflow-hidden text-center">
          <div className="relative bg-forest px-6 py-12">
            <div className="dot-grid-light absolute inset-0" aria-hidden />
            <motion.span
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 300, damping: 18, delay: 0.1 }}
              className="relative mx-auto grid size-16 place-items-center rounded-full bg-lime text-forest"
            >
              {draft ? <FilePen className="size-8" aria-hidden /> : <CheckCircle2 className="size-8" aria-hidden />}
            </motion.span>
            <h1 className="relative mt-5 text-2xl font-bold text-white">
              {draft ? (isEdit ? "Draft updated" : "Draft saved") : "Listing published"}
            </h1>
            <p className="relative mx-auto mt-2 max-w-md text-white/70">
              <span className="font-semibold text-white">{donation.title}</span> · {formatQuantity(donation.quantity, donation.unit)}
              {donation.saleQuantity > 0 && <> · {donation.saleQuantity} for sale</>}
              {donation.donationQuantity > 0 && <> · {donation.donationQuantity} for NGOs</>}
            </p>
          </div>
          <div className="p-6 sm:p-8">
            <p className="text-sm text-muted">
              Reference <span className="font-semibold text-ink">{donation.id}</span> ·{" "}
              {isSupabase ? "Saved to your Supabase PostgreSQL database." : "Saved locally in your browser, not sent to a backend."}
            </p>
            <div className="mt-6 flex flex-col flex-wrap justify-center gap-2 sm:flex-row">
              {!draft && donation.donationQuantity > 0 && (
                <ButtonLink href={`/dashboard/matching?donation=${donation.id}`}>
                  <Sparkles aria-hidden /> Recommend an NGO
                </ButtonLink>
              )}
              {!draft && donation.saleQuantity > 0 && (
                <ButtonLink href="/dashboard/marketplace" variant="secondary">
                  <Store aria-hidden /> See it in the marketplace
                </ButtonLink>
              )}
              <ButtonLink href={`/dashboard/donations/${donation.id}`} variant="secondary">
                View listing
              </ButtonLink>
              {isEdit && draft ? (
                <Button variant="ghost" onClick={onAnother}>
                  <FilePen aria-hidden /> Keep editing
                </Button>
              ) : (
                <Button variant="ghost" onClick={onAnother}>
                  <Plus aria-hidden /> Create another
                </Button>
              )}
            </div>
          </div>
        </Panel>
      </motion.div>
    </AnimatePresence>
  );
}

function FormSkeleton() {
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-6">
        <Skeleton className="h-10 w-72" />
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-64 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-96 rounded-2xl" />
    </div>
  );
}
