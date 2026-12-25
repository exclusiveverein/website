"use client";
import Link from "next/link";
import { Becherwurf } from "@/components/spiele/becherwurf";
import { KoederSpielhalle } from "@/components/spielhalle/koeder";
import { buttonVariants } from "@/components/ui/button";
import { useKonto } from "@/lib/use-konto";

/** 404: Mitglieder sehen den Becherwurf, alle anderen die Köder-Spielhalle (siehe koeder.tsx). */
export function Fehlerseite() {
  const { bereit, aktiv } = useKonto();
  if (!bereit) return <p className="py-24 text-center text-muted">Lädt …</p>;
  if (!aktiv) return <KoederSpielhalle />;
  return (
    <div className="mx-auto grid max-w-5xl gap-10 px-4 py-14 md:grid-cols-2 md:items-center md:px-8">
      <div>
        <p className="breit text-7xl text-primary">404</p>
        <h1 className="breit mt-2 text-3xl">Daneben.</h1>
        <p className="mt-3 text-muted">Diese Seite gibt es nicht. Aber wo du schon mal hier bist: ein Wurf geht noch, oder eine Runde in der <Link href="/spielhalle" className="font-semibold text-primary underline underline-offset-4">Spielhalle</Link>.</p>
        <Link href="/" className={buttonVariants() + " mt-6"}>Zur Startseite</Link>
      </div>
      <div className="kante bg-card p-5"><Becherwurf /></div>
    </div>
  );
}
