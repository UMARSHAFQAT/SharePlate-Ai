import { ArrowLeft } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { LogoMark } from "@/components/ui/logo";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-6">
      <div className="max-w-md text-center">
        <LogoMark className="mx-auto size-12" />
        <p className="mt-8 font-display text-sm font-bold text-emerald">404</p>
        <h1 className="mt-2 text-3xl font-bold">This page went to compost</h1>
        <p className="mt-3 text-muted">The page you&apos;re looking for doesn&apos;t exist. Let&apos;s get you back to something useful.</p>
        <div className="mt-8 flex justify-center gap-2">
          <ButtonLink href="/" variant="secondary">
            <ArrowLeft aria-hidden /> Home
          </ButtonLink>
          <ButtonLink href="/dashboard">Open dashboard</ButtonLink>
        </div>
      </div>
    </main>
  );
}
