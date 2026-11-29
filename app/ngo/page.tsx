import type { Metadata } from "next";
import { NgoOverview } from "@/components/ngo/ngo-panel";

export const metadata: Metadata = { title: "NGO Dashboard" };

export default function Page() {
  return <NgoOverview />;
}
