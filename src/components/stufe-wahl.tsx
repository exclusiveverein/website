"use client";
import { STUFEN, type Stufe } from "@/lib/spielhalle/typen";
import { cn } from "@/lib/utils";

export const STUFE_NAME: Record<Stufe, string> = { leicht: "Leicht", mittel: "Mittel", schwer: "Schwer" };

/** Auswahl Leicht | Mittel | Schwer mit einer Zeile, was die Stufe ändert. */
export function StufeWahl({ wert, setzen, text, titel = "Stufe" }: { wert: Stufe; setzen: (s: Stufe) => void; text?: string; titel?: string }) {
  return (
    <div className="grid gap-1.5">
      <div role="radiogroup" aria-label={titel} className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-sm font-semibold">{titel}</span>
        {STUFEN.map((s) => (
          <button key={s} type="button" role="radio" aria-checked={wert === s} onClick={() => setzen(s)}
            className={cn("kante kante-s px-3 py-1.5 text-sm font-semibold", wert === s ? "bg-foreground text-background" : "bg-foreground/[.06] hover:bg-foreground/[.12]")}>{STUFE_NAME[s]}</button>
        ))}
      </div>
      {text && <p className="text-xs text-muted">{text}</p>}
    </div>
  );
}
