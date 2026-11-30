import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DonationsBrowser } from "@/components/donations/donations-browser";
import { isDbConfigured } from "@/lib/server/db";

export const metadata: Metadata = { title: "NGO Donations" };

export default function DonationsPage() {
  // With real accounts, NGOs claim food from their own panel (/ngo/donations);
  // this single-user portal only makes sense in the offline demo.
  if (isDbConfigured()) redirect("/dashboard/my-donations");
  return <DonationsBrowser scope="all" />;
}
