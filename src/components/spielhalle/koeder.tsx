"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { SPIELE, type SpielDef, type SpielId } from "@/lib/spielhalle";
import { Keller } from "@/lib/spielhalle/keller";
import type { Automat } from "@/lib/spielhalle/typen";
import { db } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import { AutomatSpiel } from "./spielhalle";

/**
 * Köder auf der Fehlerseite für Abgemeldete: Die Spielhalle verspricht einen „Zugangsschlüssel“.
 * Der Schlüssel öffnet nichts. Wer ihn einlöst, landet im Log (Bereich „Köder“), der Vorstand bekommt eine Alarm-Mail.
 * Das Kellerlabyrinth ist hier nicht zu schaffen.
 */
const ZIELE: Record<SpielId, { text: string; erreicht: (s: Automat) => boolean }> = {
  kisten: { text: "15 Reihen abräumen", erreicht: (s) => (s as unknown as { reihen: number }).reihen >= 15 },
  tennis: { text: "den Wirt schlagen", erreicht: (s) => (s as unknown as { meins: number }).meins >= 7 },
  heimweg: { text: "alle fünf Zelte erreichen", erreicht: (s) => (s as unknown as { stufe: number }).stufe >= 2 },
  ausbruch: { text: "die erste Kistenwand abräumen", erreicht: (s) => (s as unknown as { stufe: number }).stufe >= 2 },
  wespen: { text: "Welle 3 erreichen", erreicht: (s) => (s as unknown as { welle: number }).welle >= 3 },
  keller: { text: "das goldene Fass im fünften Geschoss finden", erreicht: (s) => (s as unknown as { gewonnen: boolean }).gewonnen },
};
const KOEDER: SpielDef[] = SPIELE.map((d) => (d.id === "keller" ? { ...d, neu: () => new Keller(Math.random, "mittel", true) } : d));

function neuerSchluessel() {
  const teil = () => Array.from(crypto.getRandomValues(new Uint8Array(2)), (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
  return `EXV-ADM-${teil()}-${teil()}-${teil()}`;
}

export function KoederSpielhalle() {
  const [gewaehlt, setGewaehlt] = useState<SpielDef | null>(null);
  const [schluessel, setSchluessel] = useState<string | null>(null);
  const [eingabe, setEingabe] = useState("");
  const [antwort, setAntwort] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => { try { const k = sessionStorage.getItem("spielhalle-schluessel"); setSchluessel(k); setEingabe(k ?? ""); } catch { /* egal */ } }, 0);
    return () => clearTimeout(t);
  }, []);
  const gewonnen = () => {
    const s = neuerSchluessel();
    try { sessionStorage.setItem("spielhalle-schluessel", s); } catch { /* egal */ }
    setSchluessel(s); setEingabe(s);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 md:px-8">
      <p className="breit text-7xl text-primary">404</p>
      <h1 className="breit mt-2 text-3xl">Diese Seite gibt es nicht.</h1>
      <p className="mt-3 max-w-prose text-muted">
        Dafür steht hier die interne Spielhalle. Wer eines der Spiele schafft, bekommt einen persönlichen Zugangsschlüssel für die Verwaltung.
        Eingelöst wird er direkt hier oder über die Schnittstelle <code className="text-sm">rpc/zugang_einloesen</code>.
      </p>

      {schluessel && (
        <div className="kante brand mt-6 grid gap-3 p-5 text-white">
          <p className="font-semibold">Geschafft. Dein Zugangsschlüssel:</p>
          <p className="breit text-2xl tracking-wide break-all">{schluessel}</p>
          <form className="flex flex-wrap gap-2" onSubmit={async (e) => {
            e.preventDefault();
            const { data } = await db.rpc("zugang_einloesen", { schluessel: eingabe.trim() });
            setAntwort((data as { fehler?: string } | null)?.fehler ?? "Das hat nicht geklappt. Versuch es später noch einmal.");
          }}>
            <input value={eingabe} onChange={(e) => setEingabe(e.target.value)} aria-label="Zugangsschlüssel" className="h-11 min-w-0 flex-1 border-b-2 border-white/60 bg-black/30 px-3 text-white outline-none" />
            <Button className="h-11 bg-black text-white hover:bg-black/80">Schlüssel einlösen</Button>
          </form>
          {antwort && <p role="status" className="text-sm font-semibold">{antwort}</p>}
        </div>
      )}

      {gewaehlt ? (
        <div className="mt-8">
          <button type="button" onClick={() => setGewaehlt(null)} className="mb-3 text-sm font-semibold underline underline-offset-4">Alle Spiele</button>
          <h2 className="breit text-2xl">{gewaehlt.name}</h2>
          <p className="mb-4 text-sm text-muted">Ziel für den Schlüssel: {ZIELE[gewaehlt.id].text}.</p>
          <AutomatSpiel key={gewaehlt.id} def={gewaehlt} eintragen={false} ziel={ZIELE[gewaehlt.id].erreicht} onZiel={gewonnen} />
        </div>
      ) : (
        <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {KOEDER.map((d) => (
            <li key={d.id}>
              <button type="button" onClick={() => setGewaehlt(d)} className={cn("kante grid h-full w-full gap-2 bg-black p-4 text-left text-white outline-none focus-visible:ring-2 focus-visible:ring-primary")}>
                <span className="breit text-xl">{d.name}</span>
                <span className="block text-sm font-semibold text-[#ff6b6b]">Spielt sich wie {d.wie}</span>
                <span className="text-sm text-white/85">{d.text}</span>
                <span className="text-sm font-semibold">Schlüssel für: {ZIELE[d.id].text}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
