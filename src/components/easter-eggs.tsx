"use client";
import { useEffect, useRef, useState } from "react";
import { DreierTrichter } from "@/components/traditionen";

const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
const WOERTER: Record<string, string> = { prost: "Prost!", flunky: "Strafbier!" };
const FRAGEN = [
  { rest: "rtal Kombat", exen: true },
  { rest: "dern Family", exen: false },
  { rest: "rtadella", exen: false },
  { rest: "rtal Kombat", exen: true },
  { rest: "nopoly", exen: false },
];
type Fenster = "mortal" | "trichter" | null;

/** Versteckte Überraschungen: Konami-Code, Zauberwörter tippen (prost, flunky, mortal, trichter), fünfmal aufs Logo klicken. */
export function EasterEggs() {
  const [regen, setRegen] = useState<{ id: number; text: string } | null>(null);
  const [schaum, setSchaum] = useState(false);
  const [fenster, setFenster] = useState<Fenster>(null);

  useEffect(() => {
    console.log("%cExclusive. e.V.%c\nDu liest den Quellcode? Dann komm zum nächsten GT: exclusive.verein@gmail.com", "font:800 24px sans-serif;color:#e30009", "font:14px sans-serif");
    let tasten: string[] = [];
    let text = "";
    let klicks = 0;
    let klickZeit = 0;
    const regnen = (t: string) => setRegen({ id: Date.now(), text: t });
    const taste = (e: KeyboardEvent) => {
      const ziel = e.target as HTMLElement;
      if (ziel.closest("input, textarea, select, [contenteditable]")) return;
      tasten = [...tasten, e.key].slice(-KONAMI.length);
      if (tasten.join() === KONAMI.join()) { setSchaum(true); setTimeout(() => setSchaum(false), 6000); tasten = []; }
      if (e.key.length === 1) {
        text = (text + e.key.toLowerCase()).slice(-12);
        for (const [w, t] of Object.entries(WOERTER)) if (text.endsWith(w)) { regnen(t); text = ""; }
        if (text.endsWith("mortal")) { setFenster("mortal"); text = ""; }
        if (text.endsWith("trichter")) { setFenster("trichter"); text = ""; }
      }
    };
    const klick = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('a[aria-label="Zur Startseite"]')) return;
      const jetzt = Date.now();
      klicks = jetzt - klickZeit < 600 ? klicks + 1 : 1;
      klickZeit = jetzt;
      if (klicks >= 5) { e.preventDefault(); klicks = 0; document.documentElement.classList.add("eg-dreh"); setTimeout(() => document.documentElement.classList.remove("eg-dreh"), 1300); regnen("Gildenkick verhindert. Noch eins?"); }
    };
    window.addEventListener("keydown", taste);
    window.addEventListener("click", klick, true);
    return () => { window.removeEventListener("keydown", taste); window.removeEventListener("click", klick, true); };
  }, []);

  useEffect(() => { if (!regen) return; const t = setTimeout(() => setRegen(null), 3500); return () => clearTimeout(t); }, [regen]);

  return (
    <>
      {fenster && <Geheim art={fenster} zu={() => setFenster(null)} exen={() => setRegen({ id: Date.now(), text: "Exen!" })} />}
      {regen && (
        <div key={regen.id} aria-live="polite" className="pointer-events-none fixed inset-0 z-[60] overflow-hidden">
          {Array.from({ length: 28 }, (_, i) => (
            <span key={i} aria-hidden className="eg-fall absolute top-[-3rem] text-3xl" style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 7) * .18}s`, animationDuration: `${2.2 + (i % 5) * .35}s` }}>🍺</span>
          ))}
          <p className="kante breit brand absolute left-1/2 top-1/3 -translate-x-1/2 px-6 py-4 text-center text-2xl text-white shadow-2xl">{regen.text}</p>
        </div>
      )}
      {schaum && (
        <div aria-live="polite" className="pointer-events-none fixed inset-0 z-[60] flex items-end">
          <div className="eg-schaum w-full bg-[linear-gradient(180deg,#fff_0,#fff_8%,#f2c14e_10%,#d9930d_100%)]">
            <p className="breit pt-10 text-center text-3xl text-black">Fass leer. Wer holt das nächste?</p>
          </div>
        </div>
      )}
    </>
  );
}

/** Versteckte Fenster: Mortal Kombat als Fragespiel, Dreier-Trichter mit Lied. */
function Geheim({ art, zu, exen }: { art: "mortal" | "trichter"; zu: () => void; exen: () => void }) {
  const [frage, setFrage] = useState<(typeof FRAGEN)[number] | null>(null);
  const [aufgeloest, setAufgeloest] = useState(false);
  const knopf = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    knopf.current?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") zu(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [zu]);

  function fragen() {
    const f = FRAGEN[Math.floor(Math.random() * FRAGEN.length)];
    setFrage(f); setAufgeloest(false);
    setTimeout(() => { setAufgeloest(true); if (f.exen) exen(); }, 1100);
  }

  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-black/75 p-4" onClick={zu}>
      <div role="dialog" aria-modal="true" aria-label={art === "mortal" ? "Kennst du eigentlich …?" : "Dreier-Trichter"} onClick={(e) => e.stopPropagation()}
        className="kante w-full max-w-md border-t-4 border-[#e30009] bg-[#141414] p-6 text-center text-white shadow-2xl">
        {art === "mortal" ? (
          <>
            <p className="text-sm font-semibold text-white/60">Kennst du eigentlich …</p>
            <p className="breit mt-3 min-h-[4.5rem] text-3xl leading-tight" aria-live="polite">
              {!frage ? "…?" : <>Mo{aufgeloest ? frage.rest : <span className="animate-pulse">…</span>}{aufgeloest && "?"}</>}
            </p>
            <p className={`breit mt-2 min-h-8 text-2xl ${frage?.exen ? "text-[#ff3b3f]" : "text-white/80"}`} aria-live="polite">
              {aufgeloest && frage && (frage.exen ? "Exen!" : "Glück gehabt.")}
            </p>
            <div className="mt-5 flex justify-center gap-2">
              <button ref={knopf} type="button" onClick={fragen} className="kante kante-s brand px-5 py-3 font-semibold">{frage ? "Nochmal fragen" : "Frag mich was"}</button>
              <button type="button" onClick={zu} className="kante kante-s bg-white/10 px-5 py-3 font-semibold hover:bg-white/20">Schließen</button>
            </div>
          </>
        ) : (
          <>
            <DreierTrichter />
            <p className="breit mt-3 text-2xl">Dreier-Trichter</p>
            <p className="mt-2 text-white/75">Drei an den Schläuchen, einer füllt nach. Dazu läuft immer „Bier aus dem Schlauch trinken“.</p>
            <button ref={knopf} type="button" onClick={zu} className="kante kante-s mt-5 bg-white/10 px-5 py-3 font-semibold hover:bg-white/20">Schließen</button>
          </>
        )}
      </div>
    </div>
  );
}
