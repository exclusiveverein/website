import type { Metadata } from "next";
import { KneipentourSeite } from "@/components/party/kneipentour";

export const metadata: Metadata = { title: "Kneipentour – Exclusive. e.V." };

export default function Seite() {
  return <KneipentourSeite />;
}
