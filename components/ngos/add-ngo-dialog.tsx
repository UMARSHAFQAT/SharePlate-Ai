"use client";

import { Building2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Switch, Textarea } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { CATEGORY_META, FOOD_CATEGORIES, NGO_TYPE_LABEL } from "@/lib/constants";
import { LAHORE_AREA_NAMES } from "@/lib/locations";
import { createNGO } from "@/lib/services/ngos";
import type { FoodCategory, NGO, VerificationStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import { createNgoPayloadSchema } from "@/lib/validation";

interface FormState {
  name: string;
  type: NGO["type"];
  area: string;
  address: string;
  mission: string;
  acceptedCategories: FoodCategory[];
  dailyCapacityMeals: string;
  coldStorage: boolean;
  hasVehicle: boolean;
  responseMinutes: string;
  verificationStatus: VerificationStatus;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  peopleServedWeekly: string;
  hours: string;
}

const INITIAL: FormState = {
  name: "",
  type: "community_kitchen",
  area: "",
  address: "",
  mission: "",
  acceptedCategories: ["prepared_meals", "bakery"],
  dailyCapacityMeals: "150",
  coldStorage: true,
  hasVehicle: false,
  responseMinutes: "35",
  verificationStatus: "pending",
  contactName: "",
  contactEmail: "",
  contactPhone: "",
  peopleServedWeekly: "250",
  hours: "Mon–Sat · 9:00–18:00",
};

export function AddNgoDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated?: (ngo: NGO) => void;
}) {
  const toast = useToast();
  const [form, setForm] = useState<FormState>(INITIAL);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [saving, setSaving] = useState(false);

  const toggleCategory = (cat: FoodCategory) => {
    setForm((prev) => {
      const exists = prev.acceptedCategories.includes(cat);
      const next = exists ? prev.acceptedCategories.filter((c) => c !== cat) : [...prev.acceptedCategories, cat];
      return { ...prev, acceptedCategories: next };
    });
  };

  const resetAndClose = () => {
    if (saving) return;
    setForm(INITIAL);
    setErrors({});
    onClose();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: form.name,
      type: form.type,
      area: form.area,
      address: form.address,
      mission: form.mission,
      acceptedCategories: form.acceptedCategories,
      dailyCapacityMeals: Number(form.dailyCapacityMeals),
      coldStorage: form.coldStorage,
      hasVehicle: form.hasVehicle,
      responseMinutes: Number(form.responseMinutes),
      verificationStatus: form.verificationStatus,
      contactName: form.contactName,
      contactEmail: form.contactEmail,
      contactPhone: form.contactPhone,
      peopleServedWeekly: Number(form.peopleServedWeekly) || 0,
      hours: form.hours,
    };

    const parsed = createNgoPayloadSchema.safeParse(payload);
    if (!parsed.success) {
      const nextErrors: Partial<Record<keyof FormState, string>> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof FormState;
        if (key && !nextErrors[key]) nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSaving(true);
    const res = await createNGO(parsed.data);
    setSaving(false);

    if (!res.ok) {
      toast({ title: "Couldn't add organization", description: res.error, variant: "error" });
      return;
    }

    toast({ title: "Organization added", description: `${res.data.name} is now in the NGO directory.`, variant: "success" });
    setForm(INITIAL);
    onClose();
    onCreated?.(res.data);
  };

  return (
    <Dialog
      open={open}
      onClose={resetAndClose}
      size="lg"
      title="Add partner NGO"
      description="Register a food bank, shelter, or community kitchen so it appears in the directory and Rescue Coordinator."
      icon={
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-lime text-forest">
          <Building2 className="size-5" aria-hidden />
        </span>
      }
      footer={
        <>
          <Button variant="secondary" onClick={resetAndClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="add-ngo-form" loading={saving}>
            Add organization
          </Button>
        </>
      }
    >
      <form id="add-ngo-form" onSubmit={submit} noValidate className="space-y-4 pb-2">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Organization name" required error={errors.name} className="sm:col-span-2">
            {(p) => <Input {...p} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Gulberg Hope Kitchen" />}
          </Field>
          <Field label="Organization type" required error={errors.type}>
            {(p) => (
              <Select {...p} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as NGO["type"] })}>
                {Object.entries(NGO_TYPE_LABEL).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Review status" error={errors.verificationStatus}>
            {(p) => (
              <Select {...p} value={form.verificationStatus} onChange={(e) => setForm({ ...form, verificationStatus: e.target.value as VerificationStatus })}>
                <option value="pending">Review pending</option>
                <option value="verified">Verified</option>
                <option value="unverified">Not reviewed</option>
              </Select>
            )}
          </Field>
          <Field label="Street address" required error={errors.address}>
            {(p) => <Input {...p} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="14-C Main Boulevard" />}
          </Field>
          <Field label="Neighborhood / area (Lahore)" required error={errors.area}>
            {(p) => (
              <>
                <Input {...p} list="lahore-ngo-areas" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} placeholder="Gulberg III" />
                <datalist id="lahore-ngo-areas">
                  {LAHORE_AREA_NAMES.map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
              </>
            )}
          </Field>
          <Field label="Mission" required error={errors.mission} className="sm:col-span-2">
            {(p) => (
              <Textarea
                {...p}
                rows={2}
                value={form.mission}
                onChange={(e) => setForm({ ...form, mission: e.target.value })}
                placeholder="Distributes evening hot meals and pantry staples to local families."
              />
            )}
          </Field>
        </div>

        <div>
          <p className="mb-1.5 text-sm font-medium text-ink">
            Accepted food categories <span className="text-danger">*</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {FOOD_CATEGORIES.map((c) => {
              const active = form.acceptedCategories.includes(c);
              return (
                <button
                  key={c}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleCategory(c)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-semibold transition",
                    active ? "border-forest bg-forest text-lime" : "border-line-strong bg-white text-ink/75 hover:border-ink/30",
                  )}
                >
                  {CATEGORY_META[c].label}
                </button>
              );
            })}
          </div>
          {errors.acceptedCategories && <p className="mt-1.5 text-[13px] font-medium text-danger-ink">{errors.acceptedCategories}</p>}
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Daily capacity (meals)" required error={errors.dailyCapacityMeals}>
            {(p) => <Input {...p} type="number" min={10} value={form.dailyCapacityMeals} onChange={(e) => setForm({ ...form, dailyCapacityMeals: e.target.value })} />}
          </Field>
          <Field label="Response time (min)" required error={errors.responseMinutes}>
            {(p) => <Input {...p} type="number" min={5} value={form.responseMinutes} onChange={(e) => setForm({ ...form, responseMinutes: e.target.value })} />}
          </Field>
          <Field label="People served / week" error={errors.peopleServedWeekly}>
            {(p) => <Input {...p} type="number" min={0} value={form.peopleServedWeekly} onChange={(e) => setForm({ ...form, peopleServedWeekly: e.target.value })} />}
          </Field>
        </div>

        <div className="divide-y divide-line rounded-xl border border-line px-4">
          <Switch
            label="Has cold storage"
            description="Can safely store refrigerated or frozen surplus."
            checked={form.coldStorage}
            onChange={(v) => setForm({ ...form, coldStorage: v })}
          />
          <Switch
            label="Has own pickup vehicle"
            description="Can dispatch a van/driver without relying on volunteers."
            checked={form.hasVehicle}
            onChange={(v) => setForm({ ...form, hasVehicle: v })}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Contact name" required error={errors.contactName}>
            {(p) => <Input {...p} value={form.contactName} onChange={(e) => setForm({ ...form, contactName: e.target.value })} placeholder="Sara Ali" />}
          </Field>
          <Field label="Contact phone" required error={errors.contactPhone}>
            {(p) => <Input {...p} type="tel" value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} placeholder="+92 300 4120199" />}
          </Field>
          <Field label="Contact email" required error={errors.contactEmail}>
            {(p) => <Input {...p} type="email" value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} placeholder="intake@organization.org" />}
          </Field>
          <Field label="Operating hours" required error={errors.hours}>
            {(p) => <Input {...p} value={form.hours} onChange={(e) => setForm({ ...form, hours: e.target.value })} placeholder="Mon–Sat · 9:00–18:00" />}
          </Field>
        </div>
      </form>
    </Dialog>
  );
}
