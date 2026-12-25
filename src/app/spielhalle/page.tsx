import type { Metadata } from "next";
import { SpielhalleSeite } from "@/components/spielhalle/spielhalle";

export const metadata: Metadata = { title: "Spielhalle – Exclusive. e.V." };

export default function Seite() {
  return <SpielhalleSeite />;
}
