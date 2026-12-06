"use client";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { lesen, schreiben } from "@/lib/rekord";

/** Fass anstechen: Den Zeiger im grünen Bereich stoppen. Jeder Treffer macht es schneller und enger. */
export function Fassanstich() {
  const [lauf, setLauf] = useState(false);
  const [wert, setWert] = useState(0);
  const [serie, setSerie] = useState(0);
  const [rekord, setRekord] = useState<number | null>(null);
  const [meldung, setMeldung] = useState("Starten und im grünen Bereich zuschlagen.");
  const t0 = useRef(0);
  const breite = Math.max(6, 22 - serie * 2);
  const mitte = 50 + ((serie * 37) % 60) - 30;

  useEffect(() => { const t = setTimeout(() => setRekord(lesen("fassanstich")), 0); return () => clearTimeout(t); }, []);
  useEffect(() => {
    if (!lauf) return;
    let id = 0;
    const tick = (t: number) => {
      if (!t0.current) t0.current = t;
      setWert(50 + Math.sin(((t - t0.current) / 1000) * (2.2 + serie * 0.35)) * 50);
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(id); t0.current = 0; };
  }, [lauf, serie]);

  function schlag() {
    if (!lauf) { setLauf(true); setSerie(0); setMeldung("Zuschlagen!"); return; }
    if (Math.abs(wert - mitte) <= breite / 2) {
      const s = serie + 1;
      setSerie(s);
      setMeldung(s % 3 === 0 ? `${s} Schläge, das Fass läuft!` : "O’zapft!");
    } else {
      setLauf(false);
      const neu = rekord === null || serie > rekord;
      if (neu && serie > 0) { schreiben("fassanstich", serie); setRekord(serie); }
      setMeldung(serie ? `Daneben. ${serie} ${serie === 1 ? "Treffer" : "Treffer in Folge"}${neu ? ", neuer Rekord!" : "."}` : "Daneben, alles nass.");
    }
  }

  return (
    <div>
      <div className="kante relative h-14 overflow-hidden bg-foreground/[.08]">
        <div className="absolute inset-y-0 bg-[#3ddc84]/70" style={{ left: `${mitte - breite / 2}%`, width: `${breite}%` }} />
        <div className="absolute inset-y-1 w-1.5 -translate-x-1/2 bg-foreground" style={{ left: `${wert}%` }} />
      </div>
      <Button className="mt-3 w-full touch-manipulation" onClick={schlag}>{lauf ? "Zuschlagen" : "Starten"}</Button>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
        <p role="status" className="font-semibold">{meldung}</p>
        <p className="text-muted tabular-nums">Serie {serie}{rekord !== null && ` · Rekord ${rekord}`}</p>
      </div>
    </div>
  );
}
