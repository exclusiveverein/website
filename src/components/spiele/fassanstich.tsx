"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { lesen, schreiben } from "@/lib/rekord";
import { db } from "@/lib/supabase";
import { cn } from "@/lib/utils";

type Eintrag = { name: string; punkte: number; ich: boolean };

/** Fass anstechen: Den Zeiger im grünen Bereich stoppen. Jeder Treffer macht es schneller und enger.
 *  Die Serie geht in die gemeinsame Bestenliste (Spiel `fassanstich` in der Spielhalle-Tabelle).
 *  Der Zeiger läuft ohne React-Neuzeichnen (nur `transform` per Ref), gezählt wird die Stelle im Moment des Tippens
 *  (`pointerdown`, nicht erst `click`), und die Geschwindigkeit ändert sich ohne Sprung. */
export function Fassanstich() {
  const [lauf, setLauf] = useState(false);
  const [serie, setSerie] = useState(0);
  const [rekord, setRekord] = useState<number | null>(null);
  const [meldung, setMeldung] = useState("Starten und im grünen Bereich zuschlagen.");
  const [liste, setListe] = useState<Eintrag[] | null>(null);
  const zeiger = useRef<HTMLDivElement>(null);
  const phase = useRef(0), zuletzt = useRef(0), serieRef = useRef(0), laufRef = useRef(false);
  /** Zeigerstelle (0–100) jetzt; die Phase läuft weiter, auch wenn sich das Tempo ändert. */
  const stelle = useCallback((jetzt: number) => {
    if (zuletzt.current) phase.current += ((jetzt - zuletzt.current) / 1000) * (2.2 + serieRef.current * 0.35);
    zuletzt.current = jetzt;
    return 50 + Math.sin(phase.current) * 50;
  }, []);

  const laden = useCallback(async () => {
    const { data } = await db.rpc("spielhalle_bestenliste");
    const r = data as { ok: boolean; liste?: Record<string, Eintrag[]> } | null;
    setListe(r?.ok ? r.liste?.["fassanstich:mittel"] ?? [] : []);
  }, []);
  useEffect(() => { const t = setTimeout(() => void laden(), 0); return () => clearTimeout(t); }, [laden]);
  const breite = Math.max(6, 22 - serie * 2);
  const mitte = 50 + ((serie * 37) % 60) - 30;

  useEffect(() => { const t = setTimeout(() => setRekord(lesen("fassanstich")), 0); return () => clearTimeout(t); }, []);
  useEffect(() => {
    if (!lauf) return;
    let id = 0;
    const tick = () => {
      const w = stelle(performance.now());
      if (zeiger.current) zeiger.current.style.transform = `translateX(${w}%)`;
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [lauf, stelle]);

  async function eintragen(punkte: number, text: string) {
    const { data } = await db.rpc("spielhalle_punkte", { spiel: "fassanstich", stufe: "mittel", punkte });
    const r = data as { ok: boolean; platz?: number } | null;
    if (r?.ok) { setMeldung(`${text} Platz ${r.platz} in der Bestenliste.`); void laden(); }
  }

  function schlag() {
    if (!laufRef.current) {
      phase.current = 0; zuletzt.current = 0; serieRef.current = 0; laufRef.current = true;
      setLauf(true); setSerie(0); setMeldung("Zuschlagen!"); return;
    }
    const wert = stelle(performance.now());
    if (Math.abs(wert - mitte) <= breite / 2) {
      const s = serie + 1;
      serieRef.current = s;
      setSerie(s);
      setMeldung(s % 3 === 0 ? `${s} Schläge, das Fass läuft!` : "O’zapft!");
    } else {
      laufRef.current = false;
      if (zeiger.current) zeiger.current.style.transform = `translateX(${wert}%)`;
      setLauf(false);
      const neu = rekord === null || serie > rekord;
      if (neu && serie > 0) { schreiben("fassanstich", serie); setRekord(serie); }
      const text = serie ? `Daneben. ${serie} ${serie === 1 ? "Treffer" : "Treffer in Folge"}${neu ? ", neuer Rekord!" : "."}` : "Daneben, alles nass.";
      setMeldung(text);
      if (serie > 0) void eintragen(serie, text);
    }
  }

  return (
    <div>
      <div className="kante relative h-14 overflow-hidden bg-foreground/[.08]">
        <div className="absolute inset-y-0 bg-[#3ddc84]/70" style={{ left: `${mitte - breite / 2}%`, width: `${breite}%` }} />
        <div ref={zeiger} className="pointer-events-none absolute inset-0 will-change-transform" style={{ transform: "translateX(0%)" }}>
          <div className="absolute inset-y-1 left-0 w-1.5 -translate-x-1/2 bg-foreground" />
        </div>
      </div>
      <Button className="mt-3 w-full touch-manipulation select-none" onPointerDown={(e) => { if (e.button === 0) schlag(); }}
        onClick={(e) => { if (e.detail === 0) schlag(); }}>{lauf ? "Zuschlagen" : "Starten"}</Button>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
        <p role="status" className="font-semibold">{meldung}</p>
        <p className="text-muted tabular-nums">Serie {serie}{rekord !== null && ` · Rekord ${rekord}`}</p>
      </div>
      <div className="mt-4 border-t border-border pt-3">
        <p className="text-sm font-semibold">Bestenliste</p>
        {liste === null ? <p className="mt-1 text-sm text-muted">Lädt …</p>
          : liste.length === 0 ? <p className="mt-1 text-sm text-muted">Noch kein Eintrag. Mach den Anfang.</p>
          : (
            <ol className="mt-1 grid gap-0.5 text-sm">
              {liste.map((e, i) => (
                <li key={i} className={cn("grid grid-cols-[1.75rem_minmax(0,1fr)_auto] gap-2", e.ich && "font-semibold text-primary")}>
                  <span className="text-right tabular-nums text-muted">{i + 1}.</span>
                  <span className="truncate">{e.name}</span>
                  <span className="text-right tabular-nums">{e.punkte} Treffer</span>
                </li>
              ))}
            </ol>
          )}
      </div>
    </div>
  );
}
