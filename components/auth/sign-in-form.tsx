"use client";

import { ArrowRight, Building2, CircleAlert, HandHeart, Loader2, ShieldCheck, ShoppingBag, Store } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { type Role, SAMPLE_ACCOUNTS, SAMPLE_PASSWORD } from "@/lib/auth";
import { cn } from "@/lib/utils";

const ROLE_ICON: Record<Role, typeof Store> = { business: Store, ngo: HandHeart, customer: ShoppingBag, admin: ShieldCheck };
const ROLE_TONE: Record<Role, string> = {
  business: "bg-tangerine-soft text-tangerine-dark",
  ngo: "bg-mint text-emerald-dark",
  customer: "bg-coral-soft text-coral-dark",
  admin: "bg-sky-soft text-sky",
};

async function signIn(email: string, password: string): Promise<{ ok: true; redirectTo: string } | { ok: false; error: string }> {
  try {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const json = await res.json().catch(() => null);
    if (json?.ok) return { ok: true, redirectTo: json.data.redirectTo };
    return { ok: false, error: json?.error ?? "Sign-in failed. Please try again." };
  } catch {
    return { ok: false, error: "Couldn't reach the server. Check your connection." };
  }
}

export function SignInForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const go = async (e: string, p: string, key: string) => {
    setError(null);
    setBusy(key);
    const result = await signIn(e, p);
    if (!result.ok) {
      setBusy(null);
      setError(result.error);
      return;
    }
    // Full navigation so the new session is used everywhere.
    window.location.href = result.redirectTo;
  };

  return (
    <div className="w-full">
      <form
        onSubmit={(ev) => {
          ev.preventDefault();
          void go(email, password, "form");
        }}
        className="space-y-4"
        noValidate
      >
        <Field label="Email">
          {(p) => <Input {...p} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />}
        </Field>
        <Field label="Password">
          {(p) => (
            <Input {...p} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required />
          )}
        </Field>
        {error && (
          <p role="alert" className="flex items-start gap-2 rounded-xl bg-danger-soft px-3 py-2.5 text-sm font-medium text-danger-ink">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {error}
          </p>
        )}
        <Button type="submit" size="lg" className="w-full" loading={busy === "form"} disabled={Boolean(busy) || !email || !password}>
          Sign in <ArrowRight aria-hidden />
        </Button>
      </form>

      <p className="mt-5 text-center text-sm text-muted">
        New to SharePlate?{" "}
        <Link href="/signup" className="font-semibold text-emerald hover:text-emerald-dark">
          Create an account
        </Link>
      </p>

      <div className="mt-8">
        <div className="flex items-center gap-3">
          <span className="h-px flex-1 bg-line" />
          <p className="text-xs font-semibold uppercase tracking-wider text-subtle">Ready-made accounts</p>
          <span className="h-px flex-1 bg-line" />
        </div>
        <p className="mt-2 text-center text-xs text-muted">
          One click signs in as each role · password <span className="font-semibold text-ink">{SAMPLE_PASSWORD}</span>
        </p>
        <ul className="mt-4 grid gap-2">
          {SAMPLE_ACCOUNTS.map((a) => {
            const Icon = a.role === "business" && a.label === "Bakery" ? Building2 : ROLE_ICON[a.role];
            return (
              <li key={a.email}>
                <button
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={() => void go(a.email, SAMPLE_PASSWORD, a.email)}
                  className="group flex w-full items-center gap-3 rounded-2xl border border-line bg-white p-3 text-left transition hover:border-forest/30 hover:shadow-soft disabled:opacity-60"
                >
                  <span className={cn("grid size-10 shrink-0 place-items-center rounded-full", ROLE_TONE[a.role])}>
                    <Icon className="size-[18px]" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold">{a.label}</span>
                    <span className="block truncate text-xs text-muted">
                      {a.who} · {a.email}
                    </span>
                  </span>
                  {busy === a.email ? (
                    <Loader2 className="size-4 animate-spin text-forest" aria-hidden />
                  ) : (
                    <ArrowRight className="size-4 text-subtle transition group-hover:translate-x-0.5 group-hover:text-forest" aria-hidden />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
