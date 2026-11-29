"use client";

import { ArrowLeft, Check, CircleAlert, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Panel } from "@/components/ui/primitives";
import { CATEGORY_META, FOOD_CATEGORIES, NGO_TYPE_LABEL } from "@/lib/constants";
import { LAHORE_AREA_NAMES } from "@/lib/locations";
import type { FoodCategory } from "@/lib/types";
import { cn } from "@/lib/utils";

type Kind = "customer" | "business" | "ngo";

const BUSINESS_TYPES: [string, string][] = [
  ["restaurant", "Restaurant"],
  ["bakery", "Bakery"],
  ["cafe", "Café"],
  ["caterer", "Caterer"],
  ["hotel", "Hotel"],
  ["wedding_hall", "Wedding hall"],
  ["event_organizer", "Event organizer"],
  ["grocer", "Grocer"],
];

const TITLES: Record<Kind, { title: string; sub: string }> = {
  customer: { title: "Create your customer account", sub: "Browse and reserve discounted surplus food near you." },
  business: { title: "Register your food business", sub: "Our team reviews every business before its listings go live, usually within a day." },
  ngo: { title: "Register your NGO", sub: "Once verified, your organization can claim surplus food for free." },
};

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <Panel className="p-5 sm:p-6">
      <h2 className="mb-5 flex items-center gap-3 text-base font-bold">
        <span className="grid size-7 place-items-center rounded-full bg-forest font-display text-xs font-bold text-lime">{n}</span>
        {title}
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </Panel>
  );
}

export function SignUpForm({ kind }: { kind: Kind }) {
  const [v, setV] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    businessName: "",
    businessType: "restaurant",
    ngoName: "",
    ngoType: "community_kitchen",
    registrationNumber: "",
    licenseNumber: "",
    address: "",
    area: "Gulberg III",
    mission: "",
    dailyCapacityMeals: "150",
    hours: "Mon–Sat · 9:00–21:00",
    coldStorage: false,
    hasVehicle: false,
    safetyAgreed: false,
  });
  const [categories, setCategories] = useState<FoodCategory[]>(["prepared_meals", "bakery"]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof v, value: string | boolean) => setV((cur) => ({ ...cur, [k]: value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const common = { role: kind, name: v.name, email: v.email, phone: v.phone, password: v.password };
    const payload =
      kind === "customer"
        ? common
        : kind === "business"
          ? { ...common, businessName: v.businessName, businessType: v.businessType, address: v.address, area: v.area, licenseNumber: v.licenseNumber, safetyAgreed: v.safetyAgreed }
          : {
              ...common,
              ngoName: v.ngoName,
              ngoType: v.ngoType,
              registrationNumber: v.registrationNumber,
              address: v.address,
              area: v.area,
              mission: v.mission,
              acceptedCategories: categories,
              dailyCapacityMeals: Number(v.dailyCapacityMeals) || 0,
              coldStorage: v.coldStorage,
              hasVehicle: v.hasVehicle,
              hours: v.hours,
            };
    try {
      const res = await fetch("/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const json = await res.json().catch(() => null);
      if (!json?.ok) {
        setError(json?.error ?? "Couldn't create your account. Please try again.");
        setBusy(false);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      window.location.href = json.data.redirectTo;
    } catch {
      setError("Couldn't reach the server. Check your connection.");
      setBusy(false);
    }
  };

  const t = TITLES[kind];
  let n = 1;

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <Link href="/signup" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden /> Choose a different account type
      </Link>
      <div>
        <h1 className="text-3xl font-extrabold">{t.title}</h1>
        <p className="mt-2 text-muted">{t.sub}</p>
      </div>

      {error && (
        <p role="alert" className="flex items-start gap-2 rounded-2xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger-ink">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {error}
        </p>
      )}

      <Section n={n++} title={kind === "customer" ? "Your details" : kind === "business" ? "Owner account" : "Contact person"}>
        <Field label="Full name" required>
          {(p) => <Input {...p} value={v.name} onChange={(e) => set("name", e.target.value)} autoComplete="name" placeholder="Ayesha Khan" />}
        </Field>
        <Field label="Phone" required>
          {(p) => <Input {...p} type="tel" value={v.phone} onChange={(e) => set("phone", e.target.value)} autoComplete="tel" placeholder="0300 1234567" />}
        </Field>
        <Field label="Email" required>
          {(p) => <Input {...p} type="email" value={v.email} onChange={(e) => set("email", e.target.value)} autoComplete="email" placeholder="you@example.com" />}
        </Field>
        <Field label="Password" required hint="At least 8 characters, with letters and a number.">
          {(p) => <Input {...p} type="password" value={v.password} onChange={(e) => set("password", e.target.value)} autoComplete="new-password" />}
        </Field>
      </Section>

      {kind === "business" && (
        <>
          <Section n={n++} title="Business details">
            <Field label="Business name" required className="sm:col-span-2">
              {(p) => <Input {...p} value={v.businessName} onChange={(e) => set("businessName", e.target.value)} placeholder="Copper Pot Kitchen" />}
            </Field>
            <Field label="Business type" required>
              {(p) => (
                <Select {...p} value={v.businessType} onChange={(e) => set("businessType", e.target.value)}>
                  {BUSINESS_TYPES.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Area" required>
              {(p) => (
                <Select {...p} value={v.area} onChange={(e) => set("area", e.target.value)}>
                  {LAHORE_AREA_NAMES.map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Street address" required className="sm:col-span-2">
              {(p) => <Input {...p} value={v.address} onChange={(e) => set("address", e.target.value)} placeholder="12-C Main Boulevard, Gulberg III, Lahore" />}
            </Field>
          </Section>
          <Section n={n++} title="Food safety">
            <Field label="Food authority license number" required hint="e.g. your Punjab Food Authority (PFA) license." className="sm:col-span-2">
              {(p) => <Input {...p} value={v.licenseNumber} onChange={(e) => set("licenseNumber", e.target.value)} placeholder="PFA-LHR-000000" />}
            </Field>
            <label className="flex cursor-pointer gap-3 rounded-2xl border border-line p-4 sm:col-span-2">
              <input type="checkbox" checked={v.safetyAgreed} onChange={(e) => set("safetyAgreed", e.target.checked)} className="mt-0.5 size-4 accent-[#0F9A5A]" />
              <span className="text-sm text-ink/85">
                <span className="flex items-center gap-1.5 font-semibold text-ink">
                  <ShieldCheck className="size-4 text-emerald" aria-hidden /> Food safety commitment
                </span>
                We only list food that was prepared, stored and handled safely, is within its safe-to-eat window, and is labelled with allergens.
              </span>
            </label>
          </Section>
        </>
      )}

      {kind === "ngo" && (
        <>
          <Section n={n++} title="Organization">
            <Field label="NGO name" required className="sm:col-span-2">
              {(p) => <Input {...p} value={v.ngoName} onChange={(e) => set("ngoName", e.target.value)} placeholder="Lahore Harvest Pantry" />}
            </Field>
            <Field label="Organization type" required>
              {(p) => (
                <Select {...p} value={v.ngoType} onChange={(e) => set("ngoType", e.target.value)}>
                  {Object.entries(NGO_TYPE_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Registration number" required hint="Social Welfare Department or SECP registration.">
              {(p) => <Input {...p} value={v.registrationNumber} onChange={(e) => set("registrationNumber", e.target.value)} placeholder="SWD-LHR-0000" />}
            </Field>
            <Field label="Area" required>
              {(p) => (
                <Select {...p} value={v.area} onChange={(e) => set("area", e.target.value)}>
                  {LAHORE_AREA_NAMES.map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Operating hours" required>
              {(p) => <Input {...p} value={v.hours} onChange={(e) => set("hours", e.target.value)} />}
            </Field>
            <Field label="Street address" required className="sm:col-span-2">
              {(p) => <Input {...p} value={v.address} onChange={(e) => set("address", e.target.value)} placeholder="Street, area, Lahore" />}
            </Field>
            <Field label="Who you serve" required className="sm:col-span-2">
              {(p) => (
                <Textarea {...p} value={v.mission} onChange={(e) => set("mission", e.target.value)} placeholder="Daily meals for 300 families in Model Town and nearby areas." />
              )}
            </Field>
          </Section>
          <Section n={n++} title="Capacity">
            <Field label="Meals you can handle per day" required>
              {(p) => <Input {...p} inputMode="numeric" value={v.dailyCapacityMeals} onChange={(e) => set("dailyCapacityMeals", e.target.value.replace(/\D/g, ""))} />}
            </Field>
            <div className="flex flex-col justify-end gap-2">
              {(
                [
                  ["coldStorage", "We have cold storage"],
                  ["hasVehicle", "We have a pickup vehicle"],
                ] as const
              ).map(([k, label]) => (
                <label key={k} className="flex cursor-pointer items-center gap-2.5 text-sm font-medium">
                  <input type="checkbox" checked={v[k]} onChange={(e) => set(k, e.target.checked)} className="size-4 accent-[#0F9A5A]" />
                  {label}
                </label>
              ))}
            </div>
            <fieldset className="sm:col-span-2">
              <legend className="mb-2 text-sm font-medium">Food you can accept</legend>
              <div className="flex flex-wrap gap-2">
                {FOOD_CATEGORIES.map((c) => {
                  const on = categories.includes(c);
                  return (
                    <button
                      key={c}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setCategories((cur) => (on ? cur.filter((x) => x !== c) : [...cur, c]))}
                      className={cn(
                        "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold transition",
                        on ? "border-forest bg-forest text-white" : "border-line-strong bg-white text-ink/80 hover:border-ink/25",
                      )}
                    >
                      {on && <Check className="size-3.5" aria-hidden />}
                      {CATEGORY_META[c].label}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </Section>
        </>
      )}

      <Button type="submit" size="lg" className="w-full" loading={busy}>
        {kind === "customer" ? "Create account" : "Submit for review"}
      </Button>
      {kind !== "customer" && (
        <p className="text-center text-xs text-muted">You can sign in right away; you&apos;ll get full access as soon as an admin approves your registration.</p>
      )}
    </form>
  );
}
