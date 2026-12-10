"use client";
import type { ZimmerPlan } from "@/lib/inhalte";

/** Zimmerverteilung eines Treffens zum Ausklappen (Schlüssel „treffen“, Feld „zimmer“). */
export function Zimmer({ z }: { z?: ZimmerPlan }) {
  if (!z?.haeuser?.length) return null;
  return (
    <details className="kante mt-6 border border-border bg-background">
      <summary className="breit cursor-pointer px-4 py-3 text-lg">Zimmerverteilung{z.stand && <span className="ml-2 text-sm font-normal text-muted">Stand {z.stand}</span>}</summary>
      <div className="grid gap-4 px-4 pb-4 md:grid-cols-3">
        {z.haeuser.map((h) => (
          <div key={h.name + h.info}>
            <h3 className="breit text-base">{h.name}</h3>
            <p className="mb-2 text-xs text-muted">{h.info}</p>
            <ul className="text-sm">
              {h.zimmer.map((r) => (
                <li key={r.name} className="border-t border-border py-1.5">
                  <span className="block text-xs text-muted">{r.name}</span>
                  <span className="font-semibold">{r.wer || "–"}</span>
                  {r.frei && <span className="block text-xs font-semibold text-primary">Frei: {r.frei}</span>}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {z.hinweis && <p className="px-4 pb-4 text-xs text-muted">{z.hinweis}</p>}
    </details>
  );
}
