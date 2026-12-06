"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Flunkyball } from "@/components/flunkyball";
import { RageCage } from "@/components/rage-cage";
import { MortalKombat, Trichtern } from "@/components/traditionen";
import { Regeln } from "@/components/regeln";
import { cn } from "@/lib/utils";

const SPIELE = {
  flunkyball: { name: "Flunkyball", text: <>Unser Klassiker beim Camping und im Herbst. Turniere mit Auslosung und Ergebnissen gibt es bei den <Link href="/turniere" className="font-semibold text-primary underline underline-offset-4">Turnieren</Link>, die Sieger <a href="#sieger" className="font-semibold text-primary underline underline-offset-4">bei den ewigen Siegern</a>.</> },
  beerpong: { name: "Beerpong", text: <>So spielen wir an Silvester. Auslosung, Spielplan und Ergebnisse gibt es bei den <Link href="/turniere" className="font-semibold text-primary underline underline-offset-4">Turnieren</Link>.</> },
  ragecage: { name: "Rage Cage", text: <>Schnell, laut und für alle gleichzeitig. Kein Turnier, sondern eine Runde für zwischendurch.</> },
  trichter: { name: "Trichtern", text: <>Mit dem Dreier-Trichter und immer mit demselben Lied.</> },
  mortal: { name: "Mortal Kombat", text: <>Unser Insider. Wer gefragt wird, hat verloren.</> },
} as const;
type Spiel = keyof typeof SPIELE;

/** Regeln aller Spiele an einer Stelle: oben das Spiel wählen, darunter die Regeln. #regeln-beerpong usw. öffnet direkt das Spiel. */
export function SpieleRegeln() {
  const [spiel, setSpiel] = useState<Spiel>("flunkyball");
  useEffect(() => {
    const ausHash = () => { const h = location.hash.replace("#regeln-", ""); if (h in SPIELE) { setSpiel(h as Spiel); document.getElementById("regeln")?.scrollIntoView(); } };
    const t = setTimeout(ausHash, 0);
    window.addEventListener("hashchange", ausHash);
    return () => { clearTimeout(t); window.removeEventListener("hashchange", ausHash); };
  }, []);
  const namen = Object.keys(SPIELE) as Spiel[];
  return (
    <div>
      <div role="tablist" aria-label="Spiel wählen" className="grid grid-cols-3 gap-1 sm:flex sm:flex-wrap sm:items-center sm:gap-x-1 sm:gap-y-2"
        onKeyDown={(e) => {
          const i = namen.indexOf(spiel);
          if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
            const n = namen[(i + (e.key === "ArrowRight" ? 1 : namen.length - 1)) % namen.length];
            setSpiel(n); document.getElementById(`tab-${n}`)?.focus();
          }
        }}>
        {namen.map((k, i) => (
          <span key={k} className="flex items-center sm:gap-1">
            {i > 0 && <span aria-hidden className="breit hidden px-1 text-[clamp(18px,2.2vw,30px)] text-foreground/25 sm:inline">|</span>}
            <button id={`tab-${k}`} role="tab" type="button" aria-selected={spiel === k} aria-controls="spiel-regeln" tabIndex={spiel === k ? 0 : -1} onClick={() => setSpiel(k)}
              className={cn("breit kante kante-s w-full px-1 py-2.5 text-sm leading-tight transition-colors sm:w-auto sm:bg-transparent sm:p-0 sm:whitespace-nowrap sm:text-[clamp(18px,2.2vw,30px)] sm:underline-offset-8 sm:[clip-path:none]",
                spiel === k ? "max-sm:bg-linear-to-r max-sm:from-[#7a0006] max-sm:to-[#e30009] text-white sm:text-primary sm:underline sm:decoration-4" : "bg-foreground/[.07] text-foreground/60 hover:text-foreground")}>
              {SPIELE[k].name}
            </button>
          </span>
        ))}
      </div>
      <p className="mb-8 mt-4 max-w-prose text-muted">{SPIELE[spiel].text}</p>
      <div id="spiel-regeln" role="tabpanel" aria-labelledby={`tab-${spiel}`}>
        {spiel === "flunkyball" ? <Flunkyball /> : spiel === "beerpong" ? <Regeln /> : spiel === "ragecage" ? <RageCage /> : spiel === "trichter" ? <Trichtern /> : <MortalKombat />}
      </div>
    </div>
  );
}
