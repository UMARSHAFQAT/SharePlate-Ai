import type { Metadata } from "next";
import { DonationsBrowser } from "@/components/donations/donations-browser";

export const metadata: Metadata = { title: "Food Listings" };

export default function MyDonationsPage() {
  return <DonationsBrowser scope="mine" />;
}
