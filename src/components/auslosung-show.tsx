"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { gruppenName } from "@/lib/format";
import type { Team } from "@/lib/supabase";

type Phase = { i: number; schritt: "dreht" | "steht" };
const mischen = <T,>(l: T[]) => [...l].sort(() => Math.random() - 0.5);

/** Walze: läuft durch zufällige Namen und bleibt auf dem gezogenen stehen. */
function Walze({ namen, ziel, dreht, topf }: { namen: string[]; ziel: string; dreht: boolean; topf: string }) {
  const [anzeige, setAnzeige] = useState(ziel);
  useEffect(() => {
    if (!dreht) { const t = setTimeout(() => setAnzeige(ziel), 0); return () => clearTimeout(t); }
    let n = 0, t: ReturnType<typeof setTimeout>;
    const weiter = () => {
      setAnzeige(namen[Math.floor(Math.random() * namen.length)] ?? ziel);
      n++;
      t = setTimeout(weiter, 45 + n * n * 1.6); // wird immer langsamer
    };
    weiter();
    return () => clearTimeout(t);
  }, [dreht, ziel, namen]);
  return (
    <div className="kante grid min-h-28 place-items-center bg-white/[.06] px-3 py-4 text-center">
      {topf && <span className="text-xs font-semibold text-white/50">{topf}</span>}
      <span className={`breit block text-2xl leading-tight sm:text-3xl ${dreht ? "text-white/60 blur-[0.5px]" : "text-white"}`}>{anzeige || "–"}</span>
    </div>
  );
}

/**
 * Auslosung als Show: Team für Team ziehen, dann die Gruppen zeigen. Überspringen jederzeit.
 * `toepfe`: true = zwei Töpfe (Walzen je Topf), false = ohne Töpfe. Ohne Angabe (Wiederholung) laufen beide Walzen über alle Namen.
 */
export function AuslosungShow({ titel, teams, toepfe, fertig }: { titel: string; teams: Team[]; toepfe?: boolean; fertig: () => void }) {
  const [reihe] = useState(() => mischen(teams));
  const alle = teams.flatMap((t) => [t.spieler1, t.spieler2]).filter(Boolean);
  const topf1 = toepfe ? teams.map((t) => t.spieler1).filter(Boolean) : alle;
  const topf2 = toepfe ? teams.map((t) => t.spieler2).filter(Boolean) : alle;
  const [p, setP] = useState<Phase>(() => ({ i: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? teams.length : 0, schritt: "dreht" }));
  const knopf = useRef<HTMLButtonElement>(null);
  const ende = p.i >= reihe.length;

  useEffect(() => {
    if (ende) { knopf.current?.focus(); return; }
    const t = setTimeout(() => setP((x) => x.schritt === "dreht" ? { ...x, schritt: "steht" } : { i: x.i + 1, schritt: "dreht" }), p.schritt === "dreht" ? 1900 : 1300);
    return () => clearTimeout(t);
  }, [p, ende]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") fertig(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [fertig]);

  const gezogen = reihe.slice(0, ende ? reihe.length : p.i + (p.schritt === "steht" ? 1 : 0));
  const aktuell = reihe[Math.min(p.i, reihe.length - 1)];
  const gruppen = [...new Set(teams.flatMap((t) => (t.gruppe ? [t.gruppe] : [])))].sort();

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`Auslosung ${titel}`} className="fixed inset-0 z-[80] overflow-y-auto bg-black text-white">
      <div className="brand h-1" />
      <div className="mx-auto max-w-4xl px-4 py-8 sm:py-12">
        <p className="text-sm font-semibold text-white/60">Auslosung</p>
        <h2 className="breit text-3xl sm:text-4xl">{titel}</h2>

        {!ende ? (
          <div className="mt-8" aria-live="polite">
            <p className="mb-3 text-white/70">Team {p.i + 1} von {reihe.length}</p>
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
              <Walze namen={topf1} ziel={aktuell.spieler1} dreht={p.schritt === "dreht"} topf={toepfe ? "Topf 1" : ""} />
              <span className="breit text-3xl text-[#e30009]">&</span>
              {aktuell.spieler2
                ? <Walze namen={topf2.length ? topf2 : topf1} ziel={aktuell.spieler2} dreht={p.schritt === "dreht"} topf={toepfe ? "Topf 2" : ""} />
                : <div className="kante grid min-h-28 place-items-center bg-white/[.06] p-3 text-center text-white/60">spielt allein</div>}
            </div>
            <p className={`mt-4 text-center text-lg transition-opacity duration-500 ${p.schritt === "steht" ? "opacity-100" : "opacity-0"}`}>
              {aktuell.gruppe ? <>landet in <b className="text-[#ff3b3f]">{gruppenName(aktuell.gruppe)}</b></> : "steht im Finale"}
            </p>
          </div>
        ) : (
          <p className="mt-6 text-lg text-white/80">Alle {reihe.length} Teams sind gezogen. Viel Glück!</p>
        )}

        <div className="mt-8 grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr))]">
          {(gruppen.length ? gruppen : [0]).map((g) => (
            <section key={g} className="kante bg-white/[.04] p-4" aria-label={g ? gruppenName(g) : "Teams"}>
              <h3 className="breit mb-2 text-lg">{g ? gruppenName(g) : "Teams"}</h3>
              <ul className="grid gap-1.5">
                {gezogen.filter((t) => (t.gruppe ?? 0) === g).map((t) => (
                  <li key={t.id} className="border-l-4 border-[#e30009] bg-white/[.06] px-3 py-2 motion-safe:animate-[rein_.4s_ease-out]">
                    <b>{t.spieler1}</b>{t.spieler2 && <> & <b>{t.spieler2}</b></>}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap gap-2">
          {!ende && <button type="button" onClick={() => setP({ i: reihe.length, schritt: "steht" })} className="kante kante-s bg-white/10 px-5 py-3 font-semibold hover:bg-white/20">Überspringen</button>}
          <button ref={knopf} type="button" onClick={fertig} className={`kante kante-s px-5 py-3 font-semibold ${ende ? "brand" : "bg-white/10 hover:bg-white/20"}`}>{ende ? "Zum Turnier" : "Schließen"}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
