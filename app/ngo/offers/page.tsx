import type { Metadata } from "next";
import { NgoOffers } from "@/components/ngo/ngo-panel";

export const metadata: Metadata = { title: "Offers & Pickups" };

export default function Page() {
  return <NgoOffers />;
}
