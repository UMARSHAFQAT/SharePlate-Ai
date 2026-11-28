import type { Metadata } from "next";
import { DonationsBrowser } from "@/components/donations/donations-browser";

export const metadata: Metadata = { title: "NGO Donations" };

export default function DonationsPage() {
  return <DonationsBrowser scope="all" />;
}
