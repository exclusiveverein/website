import type { Metadata } from "next";
import { ZumTurnier } from "@/components/zum-turnier";

export const metadata: Metadata = { title: "Beerpong – Exclusive. e.V." };

/** Alte Adresse: führt zum neuesten Beerpong-Turnier. */
export default function Seite() {
  return <ZumTurnier spiel="beerpong" />;
}
