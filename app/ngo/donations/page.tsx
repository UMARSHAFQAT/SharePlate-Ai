import type { Metadata } from "next";
import { NgoAvailable } from "@/components/ngo/ngo-panel";

export const metadata: Metadata = { title: "Available Donations" };

export default function Page() {
  return <NgoAvailable />;
}
