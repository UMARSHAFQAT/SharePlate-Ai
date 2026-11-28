import type { Metadata } from "next";
import { Suspense } from "react";
import { MatchingWorkspace } from "@/components/matching/matching-workspace";

export const metadata: Metadata = { title: "AI Rescue Coordinator" };

export default function MatchingPage() {
  return (
    <Suspense>
      <MatchingWorkspace />
    </Suspense>
  );
}
