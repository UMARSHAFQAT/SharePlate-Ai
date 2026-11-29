import type { Metadata } from "next";
import { NgoHistory } from "@/components/ngo/ngo-panel";

export const metadata: Metadata = { title: "Received Food" };

export default function Page() {
  return <NgoHistory />;
}
