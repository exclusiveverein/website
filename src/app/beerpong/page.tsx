import type { Metadata } from "next";
import Link from "next/link";
import { Beerpong } from "@/components/beerpong";
import { Becherwurf } from "@/components/spiele/becherwurf";

export const metadata: Metadata = { title: "Beerpong – Exclusive. e.V." };

export default function Seite() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 md:px-8">
      <Link href="/" className="text-sm font-semibold text-primary underline underline-offset-4">Zur Startseite</Link>
      <h1 className="breit mb-6 mt-2 text-4xl">Beerpong · Silvester 2026</h1>
      <Beerpong />
      <section className="kante mt-10 max-w-xl bg-card p-5" aria-labelledby="wurf-titel">
        <h2 id="wurf-titel" className="breit text-xl">Zum Aufwärmen: Becherwurf</h2>
        <p className="mb-4 mt-1 text-sm text-muted">Erst Richtung stoppen, dann Kraft. Alle zehn Becher mit möglichst wenigen Würfen. Der Rekord bleibt auf deinem Gerät.</p>
        <Becherwurf />
      </section>
    </div>
  );
}
