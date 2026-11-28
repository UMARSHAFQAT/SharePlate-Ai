"use client";

import { TriangleAlert } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Panel } from "@/components/ui/primitives";

export default function DashboardError({ reset }: { error: Error; reset: () => void }) {
  return (
    <Panel className="mx-auto mt-10 max-w-lg p-8 text-center">
      <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-danger-soft text-danger-ink">
        <TriangleAlert className="size-5" aria-hidden />
      </span>
      <h1 className="mt-5 text-xl font-bold">Something went wrong</h1>
      <p className="mt-2 text-sm text-muted">
        This part of the demo hit an unexpected error. Try again — and if it keeps happening, reset the demo data from Settings.
      </p>
      <div className="mt-6 flex justify-center gap-2">
        <ButtonLink href="/dashboard" variant="secondary">Go to overview</ButtonLink>
        <Button onClick={reset}>Try again</Button>
      </div>
    </Panel>
  );
}
