import type { Metadata } from "next";
import { SiteFooter } from "@/components/landing/closing";
import { SiteHeader } from "@/components/landing/site-header";

export const metadata: Metadata = { title: "Privacy & Terms" };

export default function LegalPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-5 py-20 sm:px-8">
        <p className="text-sm font-semibold text-emerald">Placeholder</p>
        <h1 className="mt-3 text-4xl font-bold">Privacy & Terms</h1>
        <p className="mt-4 text-muted">
          SharePlate AI is a hackathon prototype. These sections are placeholders and will be replaced with reviewed legal
          documents before any public launch.
        </p>
        <section id="privacy" className="mt-14 scroll-mt-24">
          <h2 className="text-2xl font-bold">Privacy</h2>
          <p className="mt-3 leading-relaxed text-ink/80">
            The demo does not send data to a server. Donations, preferences and profile edits you make are stored only in
            your browser&apos;s local storage and can be cleared at any time from Settings → Reset demo data.
          </p>
        </section>
        <section id="terms" className="mt-12 scroll-mt-24">
          <h2 className="text-2xl font-bold">Terms</h2>
          <p className="mt-3 leading-relaxed text-ink/80">
            All organizations, people, addresses, verification statuses and figures in this demo are fictional. Nothing in the
            demo represents a real partnership, a real food-safety review or real-world impact.
          </p>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
