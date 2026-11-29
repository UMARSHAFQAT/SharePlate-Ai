import type { Metadata } from "next";
import { MyReservations } from "@/components/shop/my-reservations";

export const metadata: Metadata = { title: "My orders" };

export default function Page() {
  return <MyReservations />;
}
