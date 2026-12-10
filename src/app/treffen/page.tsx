import type { Metadata } from "next";
import { TreffenSeite } from "@/components/treffen-seite";

export const metadata: Metadata = { title: "Treffen – Exclusive. e.V." };

export default function Seite() {
  return <TreffenSeite />;
}
