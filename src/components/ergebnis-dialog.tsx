"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { Spiel } from "@/lib/supabase";
import { cn } from "@/lib/utils";

/**
 * Ergebnis eintragen: Sieger wählen und angeben, wie viele Becher beim Sieger noch stehen.
 * Gespeichert wird wie bisher als getroffene Becher je Team (Sieger 10, Verlierer 10 minus Restbecher).
 */
export function ErgebnisDialog({ spiel, name, meldung, speichern, schliessen, flunky = false }: {
  spiel: Spiel; name: (id: string | null) => string; meldung: string;
  speichern: (a: number, b: number, straf?: { straf_a: number; straf_b: number }) => void; schliessen: () => void; flunky?: boolean;
}) {
  const fertig = spiel.becher_a !== null && spiel.becher_b !== null;
  const [straf, setStraf] = useState({ a: spiel.straf_a ?? 0, b: spiel.straf_b ?? 0 });
  const [sieger, setSieger] = useState<"a" | "b" | null>(fertig ? (spiel.becher_a! > spiel.becher_b! ? "a" : "b") : null);
  const [rest, setRest] = useState<number>(fertig ? Math.max(1, 10 - Math.min(spiel.becher_a!, spiel.becher_b!)) : 1);
  const wahl = "kante kante-s flex-1 px-3 py-3 text-left font-semibold";

  return (
    <div role="dialog" aria-modal="true" aria-label="Ergebnis eintragen" className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 text-base">
      <form className="w-full max-w-sm" onSubmit={(e) => {
        e.preventDefault();
        if (!sieger) return;
        if (flunky) { speichern(sieger === "a" ? 1 : 0, sieger === "b" ? 1 : 0, { straf_a: straf.a, straf_b: straf.b }); return; }
        const verlierer = 10 - rest;
        speichern(sieger === "a" ? 10 : verlierer, sieger === "b" ? 10 : verlierer);
      }}>
        <Card title="Ergebnis eintragen">
          {meldung && <p role="alert" className="mb-2 text-primary">{meldung}</p>}
          <p className="mb-2 text-sm font-semibold">Wer hat gewonnen?</p>
          <div className="mb-4 flex gap-2">
            {(["a", "b"] as const).map((k) => (
              <button key={k} type="button" aria-pressed={sieger === k} onClick={() => setSieger(k)} className={cn(wahl, sieger === k ? "brand text-white" : "bg-foreground/[.06] hover:bg-foreground/[.12]")}>
                {name(spiel[`team_${k}`])}
              </button>
            ))}
          </div>
          {flunky ? (
            <>
              <p className="mb-2 text-sm font-semibold">Strafbiere je Team</p>
              <div className="mb-1 grid gap-2">
                {(["a", "b"] as const).map((k) => (
                  <div key={k} className="flex items-center justify-between gap-3">
                    <span className="min-w-0 truncate">{name(spiel[`team_${k}`])}</span>
                    <span className="flex items-center gap-1">
                      <button type="button" aria-label={`Ein Strafbier weniger für ${name(spiel[`team_${k}`])}`} onClick={() => setStraf((s) => ({ ...s, [k]: Math.max(0, s[k] - 1) }))} className="kante kante-s size-10 bg-foreground/[.06] text-lg font-semibold hover:bg-foreground/[.12]">−</button>
                      <b className="w-8 text-center text-lg tabular-nums" aria-live="polite">{straf[k]}</b>
                      <button type="button" aria-label={`Ein Strafbier mehr für ${name(spiel[`team_${k}`])}`} onClick={() => setStraf((s) => ({ ...s, [k]: Math.min(20, s[k] + 1) }))} className="kante kante-s size-10 bg-foreground/[.06] text-lg font-semibold hover:bg-foreground/[.12]">+</button>
                    </span>
                  </div>
                ))}
              </div>
              <p className="mb-4 mt-2 text-xs text-muted">Zählt bei Gleichstand in der Gruppe: Wer weniger Strafbiere hat, steht vorn.</p>
            </>
          ) : (
            <>
              <p className="mb-2 text-sm font-semibold">Wie viele Becher stehen beim Sieger noch?</p>
              <div className="mb-1 grid grid-cols-5 gap-1.5">
                {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                  <button key={n} type="button" aria-pressed={rest === n} onClick={() => setRest(n)} className={cn("kante kante-s h-11 font-semibold tabular-nums", rest === n ? "brand text-white" : "bg-foreground/[.06] hover:bg-foreground/[.12]")}>{n}</button>
                ))}
              </div>
              <p className="mb-4 text-xs text-muted">Zählt bei Gleichstand in der Gruppe: Restbecher werden dem Sieger gutgeschrieben und dem Verlierer abgezogen.</p>
            </>
          )}
          <div className="flex gap-2"><Button disabled={!sieger}>Speichern</Button><Button type="button" variant="outline" onClick={schliessen}>Abbrechen</Button></div>
        </Card>
      </form>
    </div>
  );
}
