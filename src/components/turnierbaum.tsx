import type { Spiel } from "@/lib/supabase";
import { cn } from "@/lib/utils";

type Props = { spiele: Spiel[]; name: (id: string | null) => string; waehle?: (g: Spiel) => void; flunky?: boolean };

function Partie({ g, name, waehle, titel, flunky }: Omit<Props, "spiele"> & { g: Spiel; titel?: string }) {
  const spielbar = Boolean(waehle && g.team_a && g.team_b);
  const fertig = g.becher_a !== null && g.becher_b !== null;
  const seiten = [[g.team_a, g.becher_a, g.becher_b], [g.team_b, g.becher_b, g.becher_a]] as const;
  return (
    <button type="button" disabled={!spielbar} onClick={() => waehle?.(g)}
      className={cn("kante kante-s w-full bg-card text-left ring-1 ring-inset ring-border", spielbar && "cursor-pointer ring-2 ring-primary")}>
      {(titel || (!fertig && g.tisch)) && <span className="block px-2 pt-1 text-xs font-semibold text-primary">{[titel, !fertig && g.tisch ? `Tisch ${g.tisch}` : ""].filter(Boolean).join(" · ")}</span>}
      {seiten.map(([id, eigen, fremd], i) => (
        <span key={i} className={cn("flex justify-between gap-2 px-2 py-1.5", i === 1 && "border-t border-border", fertig && eigen! > fremd! && "font-bold", !id && "text-muted")}>
          <span>{name(id)}</span><span className="tabular-nums" title={flunky ? "Strafbiere" : undefined}>{flunky ? (fertig ? `${(i === 0 ? g.straf_a : g.straf_b) ?? 0} SB` : "–") : eigen ?? "–"}</span>
        </span>
      ))}
      {spielbar && !fertig && <span className="block border-t border-border px-2 py-1 text-center text-xs text-primary">Punkte eintragen</span>}
    </button>
  );
}

/** K.-o.-Baum: eine Spalte je Runde, fehlende Partien der ersten Runde sind Freilose. */
export function Turnierbaum({ spiele, name, waehle, flunky }: Props) {
  const ko = spiele.filter((g) => g.phase === "ko");
  if (!ko.length) return <p className="text-muted">Noch kein Turnierbaum ausgelost.</p>;
  const runden = Math.max(...ko.map((g) => g.runde));
  const finde = (r: number, p: number) => ko.find((g) => g.runde === r && g.position === p);
  const titel = (r: number) => (r === runden ? "Finale" : r === runden - 1 ? "Halbfinale" : r === runden - 2 ? "Viertelfinale" : `Runde ${r}`);
  const finale = finde(runden, 1);
  const sieger = finale && finale.becher_a !== null && finale.becher_b !== null ? (finale.becher_a > finale.becher_b ? finale.team_a : finale.team_b) : null;
  const platz3 = finde(runden, 0);
  const hoehe = 2 ** (runden - 1) * 116;
  return (
    <div>
      <div className="overflow-x-auto pb-2">
        <div className="flex w-max min-w-full text-sm">
          {Array.from({ length: runden }, (_, i) => i + 1).map((r) => (
            <div key={r} className="w-52 shrink-0">
              <h3 className="mb-2 text-center font-bold">{titel(r)}</h3>
              <div className="flex flex-col" style={{ height: hoehe }}>
                {Array.from({ length: 2 ** (runden - r) }, (_, i) => i + 1).map((p) => {
                  const g = finde(r, p);
                  const weiter = finde(r + 1, Math.ceil(p / 2));
                  const frei = weiter ? (p % 2 ? weiter.team_a : weiter.team_b) : null;
                  return (
                    <div key={p} className="relative flex flex-1 items-center px-3">
                      {r > 1 && <span className="absolute left-0 w-3 border-t-2 border-border" />}
                      {g ? <Partie g={g} name={name} waehle={waehle} flunky={flunky} /> : <div className="w-full border border-dashed border-border p-2"><b>{name(frei)}</b><span className="block text-xs text-muted">Freilos</span></div>}
                      {r < runden && (
                        <>
                          <span className="absolute right-0 w-3 border-t-2 border-border" />
                          <span className={cn("absolute right-0 h-1/2 border-r-2 border-border", p % 2 ? "top-1/2" : "bottom-1/2")} />
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
      {sieger && <p className="kante brand breit my-3 p-4 text-center text-2xl text-white">Sieger: {name(sieger)}</p>}
      {platz3 && <div className="mt-2 max-w-52 text-sm"><Partie g={platz3} name={name} waehle={waehle} flunky={flunky} titel="Spiel um Platz 3" /></div>}
    </div>
  );
}
