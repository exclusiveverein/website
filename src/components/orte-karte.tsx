"use client";
import { useState } from "react";
import { CHRONIK, LAGE } from "@/lib/chronik";
import { KARTE, UMRISS } from "@/lib/deutschland";
import { cn } from "@/lib/utils";

const punkt = ([lat, lon]: [number, number]) => [(lon - KARTE.lon0) * KARTE.k * KARTE.s, (KARTE.lat1 - lat) * KARTE.s] as const;

/** Alle Treffen seit 2015 auf einer Deutschlandkarte; Kreisgröße = Anzahl der Besuche. */
export function OrteKarte() {
  const [jahr, setJahr] = useState<number | null>(null);
  const besuche = new Map<string, number[]>();
  for (const c of CHRONIK) for (const o of c.orte) besuche.set(o, [...(besuche.get(o) ?? []), c.jahr]);
  const orte = [...besuche.entries()].sort((a, b) => a[1].length - b[1].length);
  const aktiv = (o: string) => jahr === null || besuche.get(o)!.includes(jahr);
  const unklar = orte.filter(([o]) => !LAGE[o]).map(([o]) => o);
  const gesamt = CHRONIK.reduce((s, c) => s + c.orte.length, 0);
  const top = orte.at(-1)!;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-start">
      <div className="kante relative bg-card p-4">
        <svg viewBox={`-10 -10 ${KARTE.breite + 20} ${KARTE.hoehe + 20}`} role="img" aria-label="Deutschlandkarte mit unseren Treffpunkten" className="w-full">
          <path d={UMRISS} fill="var(--foreground)" fillOpacity=".06" stroke="var(--foreground)" strokeOpacity=".35" strokeWidth="1.5" strokeLinejoin="round" />
          {orte.map(([o, jahre]) => {
            const l = LAGE[o];
            if (!l) return null;
            const [x, y] = punkt(l);
            const r = 6 + Math.sqrt(jahre.length) * 5;
            return (
              <g key={o} className={cn("transition-opacity", aktiv(o) ? "opacity-100" : "opacity-15")}>
                <circle cx={x} cy={y} r={r} fill="#d40000" fillOpacity=".85" stroke="var(--card)" strokeWidth="2" />
                {jahre.length > 1 && <text x={x} y={y + 4.5} textAnchor="middle" fontSize="13" fontWeight="800" fill="#fff">{jahre.length}</text>}
                <title>{`${o}: ${jahre.join(", ")}`}</title>
              </g>
            );
          })}
          {orte.filter(([o]) => LAGE[o] && aktiv(o) && (jahr !== null || besuche.get(o)!.length > 1)).map(([o]) => {
            const [x, y] = punkt(LAGE[o]!);
            return <text key={`t${o}`} x={x + 14} y={y + 4} fontSize="14" fontWeight="700" fill="var(--foreground)" style={{ paintOrder: "stroke", stroke: "var(--card)", strokeWidth: 4 }}>{o}</text>;
          })}
        </svg>
        {unklar.length > 0 && <p className="mt-2 text-xs text-muted">Noch ohne Punkt auf der Karte: {unklar.join(", ")}.</p>}
      </div>
      <div>
        <p className="text-lg"><b className="breit text-4xl tabular-nums">{gesamt}</b> Treffen an <b className="tabular-nums">{besuche.size}</b> Orten. Am häufigsten: <b>{top[0]}</b> ({top[1].length}×).</p>
        <p className="mt-1 text-sm text-muted">Jahr antippen, um nur seine Orte auf der Karte zu sehen.</p>
        <ol className="mt-5">
          {CHRONIK.map((c) => (
            <li key={c.jahr}>
              <button type="button" aria-pressed={jahr === c.jahr} onClick={() => setJahr(jahr === c.jahr ? null : c.jahr)}
                className={cn("grid w-full grid-cols-[4.5rem_1fr] items-baseline gap-3 border-t border-border py-2.5 text-left hover:bg-foreground/[.04]", jahr === c.jahr && "bg-primary/10")}>
                <span className="breit text-xl tabular-nums text-primary">{c.jahr}</span>
                <span className="text-sm">{c.orte.join(", ")}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
