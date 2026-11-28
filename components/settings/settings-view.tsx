"use client";

import { Database, KeyRound, Lock, RotateCcw, ShieldCheck, Trash2 } from "lucide-react";
import { useState } from "react";
import { ResetDemoDialog } from "@/components/dashboard/reset-demo-dialog";
import { PageHeader } from "@/components/dashboard/page-header";
import { DemoBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Switch } from "@/components/ui/field";
import { Panel, Skeleton } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { COMMISSION_OPTIONS, DONOR_TYPE_LABEL } from "@/lib/constants";
import { useDemoState } from "@/lib/hooks";
import { setCommissionRate, setDisplayPreference, setNotificationPreference, updateProfile } from "@/lib/services/profile";
import type { DemoProfile, DisplayPreferences, DonorType, NotificationPreferences } from "@/lib/types";
import { formatMoney, initials } from "@/lib/utils";

export function SettingsView() {
  const { ready } = useDemoState();
  return (
    <>
      <PageHeader eyebrow={<DemoBadge label="Saved in this browser" />} title="Settings" description="Manage your demo profile, organization details and preferences." />
      {ready ? <SettingsContent /> : <Skeleton className="h-[600px] rounded-2xl" />}
    </>
  );
}

const NOTIFICATIONS: { key: keyof NotificationPreferences; label: string; description: string }[] = [
  { key: "urgentAlerts", label: "Urgent donation alerts", description: "Notify me when a donation portion expires in under 3 hours without an NGO." },
  { key: "statusUpdates", label: "Status updates", description: "Customer reservations, NGO responses, pickups and receipts on my listings." },
  { key: "matchSuggestions", label: "Match suggestions", description: "Suggested organizations when I list a new donation." },
  { key: "weeklyDigest", label: "Weekly impact digest", description: "A Monday summary of meals shared and food rescued." },
];

const DISPLAY: { key: keyof DisplayPreferences; label: string; description: string }[] = [
  { key: "reduceMotion", label: "Reduce motion", description: "Minimize animations and transitions across the app." },
  { key: "compactTables", label: "Compact tables", description: "Show more rows by tightening table spacing." },
  { key: "use24HourTime", label: "24-hour time", description: "Display times like 18:30 instead of 6:30 PM." },
];

function SettingsContent() {
  const { profile, preferences } = useDemoState();
  const toast = useToast();
  const [draft, setDraft] = useState<DemoProfile>(profile);
  const [saving, setSaving] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [error, setError] = useState<Partial<Record<"name" | "email" | "orgName", string>>>({});
  const dirty = JSON.stringify(draft) !== JSON.stringify(profile);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: typeof error = {};
    if (draft.name.trim().length < 2) next.name = "Enter your full name.";
    if (!/^\S+@\S+\.\S+$/.test(draft.email)) next.email = "Enter a valid email address.";
    if (draft.organization.name.trim().length < 2) next.orgName = "Enter your organization's name.";
    setError(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    const res = await updateProfile(draft);
    setSaving(false);
    if (!res.ok) {
      toast({ title: "Couldn't save profile", description: res.error, variant: "error" });
      return;
    }
    toast({ title: "Profile saved", description: "Changes have been saved." });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
      <nav aria-label="Settings sections" className="hidden lg:block">
        <ul className="sticky top-24 space-y-0.5 text-sm">
          {[
            ["#profile", "Profile"],
            ["#notifications", "Notifications"],
            ["#display", "Display"],
            ["#revenue", "Revenue model"],
            ["#security", "Security"],
            ["#demo", "Demo data"],
          ].map(([href, label]) => (
            <li key={href}>
              <a href={href} className="block rounded-lg px-3 py-2 font-medium text-ink/70 transition hover:bg-white hover:text-ink">
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="space-y-6">
        <form id="profile" onSubmit={save} noValidate className="scroll-mt-24">
          <Panel>
            <SectionHead title="Profile & organization" description="Used to pre-fill new donations and shown to organizations." />
            <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
              <div className="flex items-center gap-4 sm:col-span-2">
                <span className="grid size-14 place-items-center rounded-full bg-forest font-display text-lg font-bold text-lime">{initials(draft.name || "?")}</span>
                <div>
                  <p className="font-semibold">{draft.name || "Your name"}</p>
                  <p className="text-[13px] text-muted">Photo upload is unavailable in the demo.</p>
                </div>
              </div>
              <Field label="Full name" required error={error.name}>
                {(p) => <Input {...p} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />}
              </Field>
              <Field label="Role">
                {(p) => <Input {...p} value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value })} />}
              </Field>
              <Field label="Email" required error={error.email}>
                {(p) => <Input {...p} type="email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} />}
              </Field>
              <Field label="Phone">
                {(p) => <Input {...p} type="tel" value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} />}
              </Field>
              <div className="h-px bg-line sm:col-span-2" />
              <Field label="Organization name" required error={error.orgName}>
                {(p) => (
                  <Input {...p} value={draft.organization.name} onChange={(e) => setDraft({ ...draft, organization: { ...draft.organization, name: e.target.value } })} />
                )}
              </Field>
              <Field label="Donor type">
                {(p) => (
                  <Select
                    {...p}
                    value={draft.organization.type}
                    onChange={(e) => setDraft({ ...draft, organization: { ...draft.organization, type: e.target.value as DonorType } })}
                  >
                    {Object.entries(DONOR_TYPE_LABEL).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Default pickup address">
                {(p) => (
                  <Input
                    {...p}
                    value={draft.organization.address}
                    onChange={(e) => setDraft({ ...draft, organization: { ...draft.organization, address: e.target.value } })}
                  />
                )}
              </Field>
              <Field label="Neighborhood">
                {(p) => (
                  <Input {...p} value={draft.organization.area} onChange={(e) => setDraft({ ...draft, organization: { ...draft.organization, area: e.target.value } })} />
                )}
              </Field>
            </div>
            <div className="flex justify-end gap-2 border-t border-line px-5 py-4 sm:px-6">
              <Button variant="ghost" disabled={!dirty || saving} onClick={() => setDraft(profile)}>
                Discard
              </Button>
              <Button type="submit" disabled={!dirty} loading={saving}>
                Save changes
              </Button>
            </div>
          </Panel>
        </form>

        <Panel id="notifications" className="scroll-mt-24">
          <SectionHead title="Notifications" description="Controls what appears in the notification center. Email delivery is not part of the demo." />
          <div className="divide-y divide-line px-5 sm:px-6">
            {NOTIFICATIONS.map((n) => (
              <Switch
                key={n.key}
                label={n.label}
                description={n.description}
                checked={preferences.notifications[n.key]}
                onChange={(v) => setNotificationPreference(n.key, v)}
              />
            ))}
          </div>
        </Panel>

        <Panel id="display" className="scroll-mt-24">
          <SectionHead title="Display" description="Applied instantly across the app." />
          <div className="divide-y divide-line px-5 sm:px-6">
            {DISPLAY.map((n) => (
              <Switch key={n.key} label={n.label} description={n.description} checked={preferences.display[n.key]} onChange={(v) => setDisplayPreference(n.key, v)} />
            ))}
          </div>
        </Panel>

        <Panel id="revenue" className="scroll-mt-24">
          <SectionHead title="Revenue model (illustrative)" description="Used to estimate platform commission and net proceeds in reports. A proposed example — not an established commercial rate." />
          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div className="text-sm">
              <p className="font-medium">Platform commission on completed sales</p>
              <p className="mt-0.5 text-[13px] text-muted">
                A {formatMoney(1000)} completed sale → {formatMoney(1000 * preferences.business.commissionRate)} commission, {formatMoney(1000 * (1 - preferences.business.commissionRate))} to the business before other costs. Donations are never charged.
              </p>
            </div>
            <div className="w-28 shrink-0">
              <Select aria-label="Illustrative commission rate" value={String(preferences.business.commissionRate)} onChange={(e) => setCommissionRate(Number(e.target.value))}>
                {COMMISSION_OPTIONS.map((o) => (
                  <option key={o} value={o}>
                    {Math.round(o * 100)}%
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </Panel>

        <Panel id="security" className="scroll-mt-24">
          <SectionHead title="Security" description="Account security arrives with authentication in a later phase." />
          <ul className="divide-y divide-line px-5 sm:px-6">
            {[
              { icon: KeyRound, label: "Change password", text: "Password sign-in isn't enabled for demo accounts." },
              { icon: ShieldCheck, label: "Two-factor authentication", text: "Not available until real accounts are supported." },
              { icon: Trash2, label: "Delete account", text: "Demo accounts can't be deleted. Use Reset demo data instead." },
            ].map((row) => (
              <li key={row.label} className="flex items-center gap-4 py-4">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-sand text-subtle">
                  <row.icon className="size-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-ink/70">{row.label}</p>
                  <p className="text-[13px] text-muted">{row.text}</p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-sand px-2 py-1 text-[11px] font-semibold text-muted">
                  <Lock className="size-3" aria-hidden /> Unavailable in demo
                </span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel id="demo" className="scroll-mt-24">
          <SectionHead title="Demo data" description="Everything you create or change is stored in this browser's local storage." />
          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-sand text-forest">
              <Database className="size-5" aria-hidden />
            </span>
            <p className="flex-1 text-sm text-muted">
              Reset to restore the original sample donations, organizations, profile and preferences. Useful before a fresh demo walkthrough.
            </p>
            <Button variant="secondary" onClick={() => setResetOpen(true)}>
              <RotateCcw aria-hidden /> Reset demo data
            </Button>
          </div>
        </Panel>
      </div>
      <ResetDemoDialog open={resetOpen} onClose={() => setResetOpen(false)} />
    </div>
  );
}

function SectionHead({ title, description }: { title: string; description: string }) {
  return (
    <div className="border-b border-line px-5 py-4 sm:px-6">
      <h2 className="text-[15px] font-bold">{title}</h2>
      <p className="mt-0.5 text-[13px] text-muted">{description}</p>
    </div>
  );
}
