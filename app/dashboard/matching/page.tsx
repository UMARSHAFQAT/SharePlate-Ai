import type { Metadata } from "next";
import { MatchingWorkspace } from "@/components/matching/matching-workspace";

export const metadata: Metadata = { title: "AI Rescue Coordinator" };

export default async function MatchingPage({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const { donation } = await searchParams;
  return <MatchingWorkspace requestedId={typeof donation === "string" ? donation : undefined} />;
}
