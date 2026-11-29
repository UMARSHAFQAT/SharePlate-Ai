import { Clock, ShieldAlert, XCircle } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthLayout } from "@/components/auth/auth-layout";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { homeFor } from "@/lib/auth";
import { getViewer } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Account status" };
export const dynamic = "force-dynamic";

export default async function PendingPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/signin");
  const home = homeFor(viewer);
  if (home !== "/pending") redirect(home);

  const isNgo = viewer.role === "ngo";
  const status = isNgo ? (viewer.ngoSuspended ? "suspended" : viewer.ngoVerification === "unverified" ? "rejected" : "pending") : viewer.approvalStatus ?? "pending";
  const orgName = isNgo ? viewer.ngoName : viewer.organizationName;

  const copy = {
    pending: {
      icon: Clock,
      tone: "bg-sun-soft text-[#9A6B00]",
      title: isNgo ? "Your NGO is being verified" : "Your business is under review",
      body: isNgo
        ? "Our team is checking your registration details. Once verified you'll be able to see and claim free surplus food from businesses near you."
        : "Our team is checking your business and food-safety details. Once approved, your listings go live for customers and NGOs.",
    },
    rejected: {
      icon: XCircle,
      tone: "bg-danger-soft text-danger-ink",
      title: "Your registration wasn't approved",
      body: "Please review the note from our team below. Contact us to update your details and apply again.",
    },
    suspended: {
      icon: ShieldAlert,
      tone: "bg-danger-soft text-danger-ink",
      title: "Your account is suspended",
      body: "Access has been paused by a SharePlate administrator. Contact the team to resolve this.",
    },
    approved: { icon: Clock, tone: "bg-mint text-emerald-dark", title: "You're approved", body: "" },
  }[status];

  return (
    <AuthLayout photo={isNgo ? "/food/volunteers.jpg" : "/food/cat-bakery.jpg"}>
      <span className={`grid size-14 place-items-center rounded-2xl ${copy.tone}`}>
        <copy.icon className="size-6" aria-hidden />
      </span>
      <h1 className="mt-6 text-3xl font-extrabold">{copy.title}</h1>
      <p className="mt-3 text-muted">{copy.body}</p>
      <dl className="mt-6 space-y-2 rounded-3xl border border-line bg-white p-5 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-muted">{isNgo ? "Organization" : "Business"}</dt>
          <dd className="font-semibold">{orgName}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted">Account</dt>
          <dd className="font-semibold">{viewer.email}</dd>
        </div>
        {viewer.reviewNote && (
          <div className="border-t border-line pt-3">
            <dt className="text-muted">Note from our team</dt>
            <dd className="mt-1 font-medium text-ink">{viewer.reviewNote}</dd>
          </div>
        )}
      </dl>
      <div className="mt-6">
        <SignOutButton />
      </div>
    </AuthLayout>
  );
}
