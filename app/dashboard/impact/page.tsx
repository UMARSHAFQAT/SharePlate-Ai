import type { Metadata } from "next";
import { ImpactReport } from "@/components/impact/impact-report";

export const metadata: Metadata = { title: "Impact & Revenue" };

export default function ImpactPage() {
  return <ImpactReport />;
}
