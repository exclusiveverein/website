"use client";
import { useEffect, useState } from "react";
import { Buehne } from "@/components/werwolf/buehne";
import type { Oeffentlich } from "@/lib/werwolf";
import { useWerwolfKanal } from "@/lib/werwolf-kanal";

/** Beamer-Ansicht: Bühne im Vollbild mit dem öffentlichen Stand, den die Spielleitung schickt. */
export function WerwolfBeamer({ startRaum }: { startRaum: string | null }) {
  const [raum, setRaum] = useState(startRaum);
  const [eingabe, setEingabe] = useState("");
  const [stand, setStand] = useState<Oeffentlich | null>(null);
  const { verbunden, senden } = useWerwolfKanal(raum, (n) => { if (n.typ === "stand") setStand(n.daten); });
  useEffect(() => { if (raum) senden({ typ: "hallo" }); }, [raum, verbunden]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!raum) {
    return (
      <form className="kante mx-auto grid max-w-sm gap-3 bg-card p-6" onSubmit={(e) => { e.preventDefault(); if (/^\d{4}$/.test(eingabe)) setRaum(eingabe); }}>
        <h2 className="breit text-xl">Beamer verbinden</h2>
        <p className="text-muted">Die vierstellige Raumnummer steht oben bei der Spielleitung.</p>
        <input value={eingabe} onChange={(e) => setEingabe(e.target.value.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" aria-label="Raumnummer" placeholder="1234"
          className="breit h-14 border-b-2 border-border bg-foreground/[.04] px-3 text-center text-3xl tracking-[.3em] outline-none focus:border-primary" />
        <button className="kante kante-s brand h-12 font-semibold text-white disabled:opacity-50" disabled={eingabe.length !== 4}>Verbinden</button>
      </form>
    );
  }
  return (
    <Buehne stand={stand} raum={raum} verbunden={verbunden}
      rechts={<button type="button" className="underline decoration-2 underline-offset-4" onClick={() => { setRaum(null); setStand(null); history.replaceState(null, "", location.pathname); }}>Schließen</button>} />
  );
}
