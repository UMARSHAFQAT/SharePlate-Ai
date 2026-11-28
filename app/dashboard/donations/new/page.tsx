import type { Metadata } from "next";
import { DonationFormPage } from "@/components/donations/donation-form";

export const metadata: Metadata = { title: "New Listing" };

export default function NewDonationPage() {
  return <DonationFormPage />;
}
