"use client";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { ANSAGE, ROLLEN, type Oeffentlich, type Rolle } from "@/lib/werwolf";
import { useWerwolfKanal } from "@/lib/werwolf-kanal";

const REIHE: Rolle[] = ["werwolf", "seher", "hexe", "jaeger", "buerger"];
// Feste Sterne (kein Zufall beim Zeichnen): x, y in %, Größe, Verzögerung
const STERNE = Array.from({ length: 46 }, (_, i) => [((i * 37) % 100), ((i * 53) % 62), 1 + (i % 3), (i % 7) * 0.7] as const);

/** Himmel über die ganze Fläche: Nacht schwarz mit Sternen und Mond, Tag tiefrot mit Sonne. Für Beamer kontrastreich, keine hellen Flächen. */
function Himmel({ nacht, woelfe }: { nacht: boolean; woelfe: boolean }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className={cn("absolute inset-0 transition-opacity duration-[1500ms]", nacht ? "opacity-100" : "opacity-0")} style={{ background: "radial-gradient(120% 90% at 80% 0%, #1a1a1a 0%, #000 60%)" }} />
      <div className={cn("absolute inset-0 transition-opacity duration-[1500ms]", nacht ? "opacity-0" : "opacity-100")} style={{ background: "radial-gradient(120% 100% at 85% 0%, #e30009 0%, #9a0008 45%, #4a0004 100%)" }} />
      <div className={cn("absolute inset-0 transition-opacity duration-1000", nacht ? "opacity-100" : "opacity-0")}>
        {STERNE.map(([x, y, g, d], i) => (
          <span key={i} className="absolute rounded-full bg-white"
            style={{ left: `${x}%`, top: `${y}%`, width: g * 2, height: g * 2, animation: `ww-funkeln ${2.5 + (i % 4)}s ${d}s ease-in-out infinite` }} />
        ))}
      </div>
      <svg viewBox="0 0 200 200" className={cn("absolute right-[6vw] top-[6vh] h-[30vh] w-[30vh] transition-all duration-[1500ms]", nacht ? "translate-y-0 opacity-100" : "translate-y-[40vh] opacity-0")}
        style={{ animation: "ww-schweben 9s ease-in-out infinite, ww-glimmen 6s ease-in-out infinite" }}>
        <path d="M128 30a74 74 0 1 0 42 128A84 84 0 0 1 128 30z" fill={woelfe ? "#e30009" : "#fff"} />
      </svg>
      <svg viewBox="0 0 200 200" className={cn("absolute right-[6vw] top-[5vh] h-[32vh] w-[32vh] transition-all duration-[1500ms]", nacht ? "translate-y-[40vh] opacity-0" : "translate-y-0 opacity-100")}>
        <g style={{ transformOrigin: "100px 100px", animation: "ww-drehen 40s linear infinite" }} stroke="#fff" strokeWidth="9" strokeLinecap="round">
          {Array.from({ length: 12 }, (_, i) => { const a = (i * Math.PI) / 6; return <line key={i} x1={100 + Math.cos(a) * 62} y1={100 + Math.sin(a) * 62} x2={100 + Math.cos(a) * 88} y2={100 + Math.sin(a) * 88} />; })}
        </g>
        <circle cx="100" cy="100" r="46" fill="#fff" />
      </svg>
    </div>
  );
}

/** Kratzspuren über dem Namen des Opfers (Werwolf-Schritt). */
const Kratzer = () => (
  <svg viewBox="0 0 100 60" aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" preserveAspectRatio="none">
    {[0, 1, 2].map((i) => (
      <path key={i} d={`M${18 + i * 22} 4 L${4 + i * 22} 56`} stroke="#e30009" strokeWidth="5" strokeLinecap="round" fill="none"
        strokeDasharray="120" style={{ animation: `ww-kratzer .5s ${0.15 * i}s ease-out both` }} />
    ))}
  </svg>
);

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

  const ende = stand?.phase === "ende";
  const nacht = !stand || ["aufbau", "verteilen", "nacht"].includes(stand.phase) || (ende && stand.gewinner === "wolf");
  let titel = "Werwolf", zeile = verbunden ? "Warte auf die Spielleitung …" : "Verbinde …";
  if (stand) {
    if (stand.phase === "aufbau") zeile = "Gleich geht es los.";
    else if (stand.phase === "verteilen") zeile = "Die Rollen werden verteilt. Niemand verrät seine Rolle.";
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
  const tote = stand && stand.phase !== "nacht" && !ende ? stand.neueTote : [];
  const nw = stand?.nachtwahl;
  const hoechste = Math.max(1, ...(stand?.stimmen.map((x) => x.anzahl) ?? [1]));
  const zeigeStimmen = !!stand?.abstimmung && stand.abstimmung !== "wolf" && stand.stimmen.length > 0;
  const schluessel = `${stand?.phase}-${stand?.runde}-${stand?.schritt}-${stand?.offen}-${stand?.abgestimmt}`;
  const offenAm = !stand || stand.phase === "aufbau" || stand.phase === "verteilen";

  return (
    <div ref={flaeche} className="fixed inset-0 z-[70] flex flex-col overflow-hidden bg-black text-white">
      <Himmel nacht={nacht} woelfe={ende && stand?.gewinner === "wolf"} />

      <div className="relative flex items-center justify-between px-[4vw] pt-[3vh] text-[max(15px,1.4vw)] font-semibold">
        <span>{offenAm ? <>Mitspielen am Handy: Werwolf → Mitspielen → Raum <span className="breit text-[1.4em]">{raum}</span></> : `Raum ${raum}`}</span>
        <span className="flex gap-5">
          {!verbunden && <span>verbindet …</span>}
          <button type="button" className="underline underline-offset-4" onClick={() => document.fullscreenElement ? document.exitFullscreen() : flaeche.current?.requestFullscreen()}>Vollbild</button>
          <button type="button" className="underline underline-offset-4" onClick={() => { setRaum(null); setStand(null); history.replaceState(null, "", location.pathname); }}>Schließen</button>
        </span>
      </div>

      <div key={schluessel} className="relative max-w-[62vw] px-[4vw] pt-[5vh]" style={{ animation: "ww-auf .9s ease-out both" }}>
        <h1 className="breit text-[clamp(44px,8vw,160px)] leading-[.92] [text-shadow:0_.4vh_2vh_rgba(0,0,0,.45)]"
          style={ende ? { animation: "ww-heulen 2.4s ease-in-out infinite" } : undefined}>{titel}</h1>
        <p className="mt-[2.5vh] text-[clamp(22px,2.8vw,56px)] font-semibold leading-tight">{zeile}</p>
      </div>

      {nw && (
        <div className="relative mt-[4vh] flex flex-wrap gap-[2vw] px-[4vw]">
          {nw.art === "wolf" && (
            <div className="relative bg-black/60 px-[2.5vw] py-[2.5vh] ring-4 ring-[#e30009]" style={{ animation: "ww-auf .5s ease-out both" }}>
              <span className="block text-[clamp(16px,1.6vw,32px)] font-semibold">Gewählt</span>
              <span className="breit relative block text-[clamp(32px,4.5vw,96px)] leading-none">{nw.opfer ?? "noch niemand"}{nw.opfer && <Kratzer key={nw.opfer} />}</span>
            </div>
          )}
          {nw.art === "hexe" && (
            <>
              <div className="bg-black/60 px-[2.5vw] py-[2.5vh] ring-4 ring-white" style={nw.gerettet ? { animation: "ww-rettung 1.4s ease-out infinite" } : undefined}>
                <span className="block text-[clamp(16px,1.6vw,32px)] font-semibold">Opfer der Werwölfe</span>
                <span className="breit block text-[clamp(28px,4vw,84px)] leading-none">{nw.opfer ?? "niemand"}</span>
                <span className="mt-[1vh] block text-[clamp(18px,1.8vw,38px)] font-semibold">{nw.gerettet ? "✚ wird gerettet" : "wird nicht gerettet"}</span>
              </div>
              <div className="relative overflow-hidden bg-black/60 px-[2.5vw] py-[2.5vh] ring-4 ring-[#e30009]">
                <span className="block text-[clamp(16px,1.6vw,32px)] font-semibold">Gifttrank</span>
                <span className="breit block text-[clamp(28px,4vw,84px)] leading-none">{nw.gift ?? "nicht benutzt"}</span>
                {nw.gift && [0, 1, 2].map((i) => <span key={i} aria-hidden className="absolute top-0 h-[2vh] w-[1vh] rounded-b-full bg-[#e30009]" style={{ left: `${25 + i * 25}%`, animation: `ww-tropfen 1.6s ${i * 0.4}s ease-in infinite` }} />)}
              </div>
            </>
          )}
        </div>
      )}

      {tote.length > 0 && (
        <ul className="relative mt-[4vh] flex flex-wrap gap-[2vw] px-[4vw]">
          {tote.map((t, i) => (
            <li key={t.name} className="relative overflow-hidden bg-black px-[3vw] py-[2.5vh] ring-4 ring-white" style={{ animation: `ww-tod 1.1s ${0.5 + i * 0.5}s ease-out both` }}>
              <span aria-hidden className="absolute inset-0 bg-[#e30009]" style={{ animation: `ww-blitz .9s ${0.5 + i * 0.5}s ease-out both` }} />
              <span className="breit relative block text-[clamp(34px,5vw,110px)] leading-none">{t.name}</span>
              {t.rolle && <span className="relative mt-[1vh] block text-[clamp(18px,2vw,42px)] font-semibold text-[#ff4d4f]">{ROLLEN[t.rolle].name}</span>}
            </li>
          ))}
        </ul>
      )}

      {zeigeStimmen && (
        <ol aria-label="Stimmen" className="relative mt-[3vh] grid max-w-[70vw] gap-[1vh] px-[4vw]">
          {stand!.stimmen.slice(0, 6).map((v) => (
            <li key={v.name} className="grid grid-cols-[minmax(0,14vw)_1fr_auto] items-center gap-[1.5vw] text-[clamp(16px,1.8vw,38px)] font-semibold">
              <span className="truncate">{v.name}</span>
              <span className="h-[2.6vh] bg-black/40"><span className="block h-full bg-white transition-[width] duration-700" style={{ width: `${(v.anzahl / hoechste) * 100}%` }} /></span>
              <span className="breit tabular-nums">{v.anzahl}</span>
            </li>
          ))}
        </ol>
      )}

      {stand && stand.spieler.length > 0 && (
        <ul className="relative mt-auto grid grid-cols-[repeat(auto-fill,minmax(max(160px,13vw),1fr))] gap-[1vw] px-[4vw] pb-[2vh] pt-[3vh]">
          {stand.spieler.map((p) => (
            <li key={p.id} className={cn("kante kante-s px-[1.2vw] py-[1.2vh] transition-colors duration-700",
              ende && p.rolle === "werwolf" ? "bg-[#e30009]" : p.lebt ? "bg-white/15" : "bg-black/70")}>
              <span className={cn("block truncate text-[clamp(18px,1.7vw,36px)] font-semibold", !p.lebt && !ende && "line-through decoration-[#e30009] decoration-4")}>
                {p.bm && <span aria-label="Bürgermeister">★ </span>}{p.name}
              </span>
              <span className="block text-[clamp(13px,1.15vw,24px)] font-semibold">{p.rolle ? ROLLEN[p.rolle].name : p.lebt ? "lebt" : "tot"}</span>
            </li>
          ))}
        </ul>
      )}

      {stand && Object.keys(stand.anzahl).length > 0 && !ende && (
        <p className="relative px-[4vw] pb-[3vh] text-[clamp(14px,1.2vw,24px)] font-semibold">
          Im Spiel: {REIHE.filter((r) => stand.anzahl[r]).map((r) => `${stand.anzahl[r]} ${stand.anzahl[r] === 1 ? ROLLEN[r].name : ROLLEN[r].mehrzahl}`).join(", ")}
        </p>
      )}
    </div>
  );
}
