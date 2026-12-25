import type { Metadata } from "next";
import { DecknamenSeite } from "@/components/party/decknamen";

export const metadata: Metadata = { title: "Decknamen – Exclusive. e.V." };

export default function Seite() {
  return <DecknamenSeite />;
}
