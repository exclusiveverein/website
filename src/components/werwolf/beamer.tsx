"use client";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { ANSAGE, ROLLEN, type Oeffentlich, type Rolle } from "@/lib/werwolf";
import { useWerwolfKanal } from "@/lib/werwolf-kanal";

const WIE = { wolf: "von den Werwölfen getötet", gift: "vergiftet", dorf: "vom Dorf hingerichtet", jaeger: "vom Jäger erschossen" } as const;
const REIHE: Rolle[] = ["werwolf", "seher", "hexe", "jaeger", "buerger"];

/** Mond mit Sternen (Nacht) bzw. Sonne (Tag), groß und ruhig, damit der Raum dunkel bleibt. */
function Himmel({ nacht }: { nacht: boolean }) {
  return (
    <svg viewBox="0 0 200 200" aria-hidden className={cn("h-[18vh] w-[18vh] shrink-0 transition-all duration-1000", nacht ? "text-white" : "text-[#d40000]")}>
      {nacht ? (
        <>
          <path d="M126 40a62 62 0 1 0 34 104A70 70 0 0 1 126 40z" fill="currentColor" />
          {[[40, 40], [64, 22], [24, 92], [170, 34], [150, 70]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 2 ? 2.5 : 3.5} fill="currentColor" className="animate-pulse" style={{ animationDelay: `${i * 0.6}s` }} />)}
        </>
      ) : (
        <g fill="none" stroke="currentColor" strokeWidth="10" strokeLinecap="round">
          <circle cx="100" cy="100" r="40" fill="currentColor" stroke="none" />
          {Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4; return <line key={i} x1={100 + Math.cos(a) * 60} y1={100 + Math.sin(a) * 60} x2={100 + Math.cos(a) * 82} y2={100 + Math.sin(a) * 82} />; })}
        </g>
      )}
    </svg>
  );
}

/** Beamer-Ansicht: zeigt nur den öffentlichen Stand, den die Spielleitung schickt. */
export function WerwolfBeamer({ startRaum }: { startRaum: string | null }) {
  const [raum, setRaum] = useState(startRaum);
  const [eingabe, setEingabe] = useState("");
  const [stand, setStand] = useState<Oeffentlich | null>(null);
  const flaeche = useRef<HTMLDivElement>(null);
  const { verbunden, senden } = useWerwolfKanal(raum, (n) => { if (n.typ === "stand") setStand(n.daten); });
  useEffect(() => { if (raum) senden({ typ: "hallo" }); }, [raum, verbunden]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!raum) {
    return (
      <form className="kante mx-auto grid max-w-sm gap-3 bg-card p-6" onSubmit={(e) => { e.preventDefault(); if (/^\d{4}$/.test(eingabe)) setRaum(eingabe); }}>
        <h2 className="breit text-xl">Beamer verbinden</h2>
        <p className="text-muted">Die vierstellige Raumnummer steht oben bei der Spielleitung.</p>
        <input value={eingabe} onChange={(e) => setEingabe(e.target.value.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" aria-label="Raumnummer" placeholder="1234"
          className="breit h-14 border-b-2 border-border bg-foreground/[.04] px-3 text-center text-3xl tracking-[.3em] outline-none focus:border-primary" />
        <button className="kante kante-s brand h-12 font-semibold text-white disabled:opacity-50" disabled={eingabe.length !== 4}>Verbinden</button>
      </form>
    );
  }

  const nacht = !stand || stand.phase === "nacht" || stand.phase === "verteilen" || (stand.phase === "ende" && stand.gewinner === "wolf");
  let titel = "Werwolf", zeile = verbunden ? "Warte auf die Spielleitung …" : "Verbinde …";
  if (stand) {
    if (stand.phase === "aufbau") { titel = "Werwolf"; zeile = "Gleich geht es los."; }
    else if (stand.phase === "verteilen") { titel = "Werwolf"; zeile = "Die Rollen werden verteilt. Niemand verrät seine Rolle."; }
    else if (stand.phase === "nacht") { titel = `Nacht ${stand.runde}`; zeile = ANSAGE[stand.schritt]; }
    else if (stand.phase === "morgen") { titel = `Morgen ${stand.runde}`; zeile = stand.neueTote.length ? "Heute Nacht gestorben:" : "Heute Nacht ist niemand gestorben."; }
    else if (stand.phase === "tag") {
      titel = `Tag ${stand.runde}`;
      zeile = !stand.bmGewaehlt ? "Wählt einen Bürgermeister. Seine Stimme zählt doppelt."
        : stand.abgestimmt ? (stand.neueTote.length ? "Das Dorf hat entschieden:" : "Heute stirbt niemand.")
        : "Wer ist ein Werwolf? Diskutiert und stimmt ab.";
    } else { titel = stand.gewinner === "wolf" ? "Die Werwölfe gewinnen" : stand.gewinner === "dorf" ? "Das Dorf gewinnt" : "Niemand überlebt"; zeile = "Alle Rollen:"; }
    if (stand.offen === "jaeger") zeile = "Der Jäger nimmt jemanden mit in den Tod …";
    if (stand.offen === "nachfolger") zeile = "Der Bürgermeister bestimmt seinen Nachfolger …";
  }
  const tote = stand && stand.phase !== "nacht" ? stand.neueTote : [];

  return (
    <div ref={flaeche} className={cn("fixed inset-0 z-[70] flex flex-col overflow-hidden transition-colors duration-1000", nacht ? "bg-black text-white" : "bg-[#f4f4f4] text-black")}>
      <div className="flex items-center justify-between px-[4vw] pt-[3vh] text-[max(14px,1.4vw)]">
        <span className="font-semibold opacity-60">Raum {raum} · {verbunden ? "verbunden" : "verbindet …"}</span>
        <span className="flex gap-4">
          <button type="button" className="font-semibold underline underline-offset-4 opacity-60 hover:opacity-100" onClick={() => document.fullscreenElement ? document.exitFullscreen() : flaeche.current?.requestFullscreen()}>Vollbild</button>
          <button type="button" className="font-semibold underline underline-offset-4 opacity-60 hover:opacity-100" onClick={() => { setRaum(null); setStand(null); history.replaceState(null, "", location.pathname); }}>Schließen</button>
        </span>
      </div>

      <div className="flex items-center gap-[4vw] px-[4vw] pt-[4vh]">
        <Himmel nacht={nacht} />
        <div className="min-w-0">
          <h1 className="breit text-[clamp(40px,7vw,140px)] leading-[.95]">{titel}</h1>
          <p className={cn("mt-[2vh] max-w-[60vw] text-[clamp(20px,2.6vw,52px)] font-semibold leading-tight", nacht ? "text-white/85" : "text-black/80")}>{zeile}</p>
        </div>
      </div>

      {tote.length > 0 && stand?.phase !== "ende" && (
        <ul className="mt-[3vh] flex flex-wrap gap-[2vw] px-[4vw]">
          {tote.map((t) => (
            <li key={t.name} className="kante brand animate-[rein_.8s_ease-out] px-[2.5vw] py-[2vh] text-white">
              <span className="breit block text-[clamp(28px,4vw,80px)] leading-none">{t.name}</span>
              <span className="mt-[1vh] block text-[clamp(16px,1.6vw,32px)]">{t.rolle ? `${ROLLEN[t.rolle].name}, ` : ""}{WIE[t.wie]}</span>
            </li>
          ))}
        </ul>
      )}

      {stand && stand.spieler.length > 0 && (
        <ul className="mt-auto grid grid-cols-[repeat(auto-fill,minmax(max(150px,13vw),1fr))] gap-[1vw] px-[4vw] pb-[3vh]">
          {stand.spieler.map((p) => (
            <li key={p.id} className={cn("kante kante-s px-[1.2vw] py-[1.2vh] transition-opacity",
              !p.lebt ? "opacity-40" : nacht ? "bg-white/10" : "bg-black/[.06]", stand.phase === "ende" && p.rolle === "werwolf" && "brand text-white opacity-100")}>
              <span className={cn("block truncate text-[clamp(16px,1.6vw,34px)] font-semibold", !p.lebt && "line-through")}>{p.bm && <span className="text-[#d40000]" aria-label="Bürgermeister">★ </span>}{p.name}</span>
              <span className="block text-[clamp(12px,1.1vw,22px)] opacity-75">{p.rolle ? ROLLEN[p.rolle].name : p.lebt ? "lebt" : "tot"}</span>
            </li>
          ))}
        </ul>
      )}

      {stand && Object.keys(stand.anzahl).length > 0 && stand.phase !== "ende" && (
        <p className={cn("px-[4vw] pb-[3vh] text-[clamp(12px,1.1vw,22px)]", nacht ? "text-white/60" : "text-black/60")}>
          Im Spiel: {REIHE.filter((r) => stand.anzahl[r]).map((r) => `${stand.anzahl[r]} ${stand.anzahl[r] === 1 ? ROLLEN[r].name : ROLLEN[r].mehrzahl}`).join(", ")}
        </p>
      )}
    </div>
  );
}
