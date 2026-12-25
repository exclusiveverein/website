"use client";
import { useEffect, useState } from "react";
import { WerwolfBeamer } from "@/components/werwolf/beamer";
import { Ruhig } from "@/lib/bewegung";
import { WerwolfLeitung } from "@/components/werwolf/leitung";
import { WerwolfMitspielen } from "@/components/werwolf/mitspielen";
import { WerwolfRollen } from "@/components/werwolf/rollen";
import { cn } from "@/lib/utils";

type Ansicht = "mitspielen" | "leitung" | "beamer" | "rollen";
const NAMEN: Record<Ansicht, string> = { mitspielen: "Mitspielen", leitung: "Spiel leiten", beamer: "Beamer", rollen: "Rollen" };

/** /werwolf: Spielleitung (mit Rollen), Beamer-Ansicht (?beamer=<raum>) und Rollenerklärung. */
export function WerwolfSeite() {
  const [ansicht, setAnsicht] = useState<Ansicht | null>(null);
  const [raum, setRaum] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => {
      const q = new URLSearchParams(location.search), b = q.get("beamer"), m = q.get("spielen"), r = b ?? m;
      setRaum(r && /^\d{4}$/.test(r) ? r : null);
      setAnsicht(b !== null ? "beamer" : m !== null ? "mitspielen" : "mitspielen");
    }, 0);
    return () => clearTimeout(t);
  }, []);
  if (!ansicht) return <p className="mx-auto max-w-6xl px-4 py-12 text-muted">Lädt …</p>;
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 md:px-8">
      <h1 className="breit text-[clamp(36px,6vw,64px)] leading-none">Werwolf</h1>
      <p className="mt-3 max-w-prose text-muted">Alle treten mit dem Handy bei und sehen dort ihre Rolle. Entweder führt eine Spielleitung durch Nacht und Tag, oder das Spiel läuft automatisch und jede Rolle handelt an ihrem eigenen Handy. Der Beamer zeigt allen, was gerade passiert, aber nie die Rollen der Lebenden.</p>
      <div role="tablist" aria-label="Ansicht" className="mb-8 mt-6 flex flex-wrap gap-2">
        {(Object.keys(NAMEN) as Ansicht[]).map((a) => (
          <button key={a} role="tab" type="button" aria-selected={ansicht === a} onClick={() => setAnsicht(a)}
            className={cn("kante kante-s px-4 py-2.5 font-semibold", ansicht === a ? "brand text-white" : "bg-foreground/[.07] hover:bg-foreground/[.12]")}>{NAMEN[a]}</button>
        ))}
      </div>
      <div role="tabpanel">
        {ansicht === "mitspielen" ? <WerwolfMitspielen startRaum={raum} /> : ansicht === "leitung" ? <WerwolfLeitung /> : ansicht === "beamer" ? <Ruhig><WerwolfBeamer startRaum={raum} /></Ruhig> : <WerwolfRollen />}
      </div>
    </div>
  );
}
