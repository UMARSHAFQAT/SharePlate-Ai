import { LockKeyhole } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthLayout } from "@/components/auth/auth-layout";
import { SignInForm } from "@/components/auth/sign-in-form";
import { homeFor } from "@/lib/auth";
import { getViewer } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

export default async function SignInPage() {
  const viewer = await getViewer();
  if (viewer) redirect(homeFor(viewer));

  return (
    <AuthLayout>
      <span className="grid size-12 place-items-center rounded-2xl bg-sand text-forest">
        <LockKeyhole className="size-5" aria-hidden />
      </span>
      <h1 className="mt-6 text-3xl font-extrabold">Welcome back</h1>
      <p className="mb-8 mt-2 text-muted">Sign in to your SharePlate account: food business, NGO, customer or admin.</p>
      <SignInForm />
    </AuthLayout>
  );
}
