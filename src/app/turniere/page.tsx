import type { Metadata } from "next";
import Link from "next/link";
import { TurniereUebersicht } from "@/components/turniere-uebersicht";

export const metadata: Metadata = { title: "Turniere – Exclusive. e.V." };

export default function Seite() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 md:px-8">
      <Link href="/" className="text-sm font-semibold text-primary underline underline-offset-4">Zur Startseite</Link>
      <h1 className="breit mb-2 mt-2 text-4xl">Turniere</h1>
      <p className="mb-8 max-w-prose text-muted">Jedes Turnier hat eine eigene Seite. An Silvester spielen wir Beerpong, beim Camping und im Herbst Flunkyball. Auslosen und Ergebnisse eintragen geht ohne Anmeldung.</p>
      <TurniereUebersicht />
    </div>
  );
}
