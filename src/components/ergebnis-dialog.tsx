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
export function ErgebnisDialog({ spiel, name, meldung, speichern, schliessen }: {
  spiel: Spiel; name: (id: string | null) => string; meldung: string;
  speichern: (a: number, b: number) => void; schliessen: () => void;
}) {
  const fertig = spiel.becher_a !== null && spiel.becher_b !== null;
  const [sieger, setSieger] = useState<"a" | "b" | null>(fertig ? (spiel.becher_a! > spiel.becher_b! ? "a" : "b") : null);
  const [rest, setRest] = useState<number>(fertig ? Math.max(1, 10 - Math.min(spiel.becher_a!, spiel.becher_b!)) : 1);
  const wahl = "kante kante-s flex-1 px-3 py-3 text-left font-semibold";

  return (
    <div role="dialog" aria-modal="true" aria-label="Ergebnis eintragen" className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 text-base">
      <form className="w-full max-w-sm" onSubmit={(e) => {
        e.preventDefault();
        if (!sieger) return;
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
          <p className="mb-2 text-sm font-semibold">Wie viele Becher stehen beim Sieger noch?</p>
          <div className="mb-1 grid grid-cols-5 gap-1.5">
            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
              <button key={n} type="button" aria-pressed={rest === n} onClick={() => setRest(n)} className={cn("kante kante-s h-11 font-semibold tabular-nums", rest === n ? "brand text-white" : "bg-foreground/[.06] hover:bg-foreground/[.12]")}>{n}</button>
            ))}
          </div>
          <p className="mb-4 text-xs text-muted">Zählt bei Gleichstand in der Gruppe: Restbecher werden dem Sieger gutgeschrieben und dem Verlierer abgezogen.</p>
          <div className="flex gap-2"><Button disabled={!sieger}>Speichern</Button><Button type="button" variant="outline" onClick={schliessen}>Abbrechen</Button></div>
        </Card>
      </form>
    </div>
  );
}
