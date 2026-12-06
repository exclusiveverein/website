"use client";
import { useEffect, useState } from "react";

const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
const WOERTER: Record<string, string> = { prost: "Prost!", flunky: "Strafbier!", mortal: "Kennst du eigentlich Mortal Kombat? Exen!", mortadella: "Kennst du eigentlich Mortadella? Glück gehabt.", modern: "Kennst du eigentlich Mo… dern Family? Glück gehabt." };

/** Versteckte Überraschungen: Konami-Code, Zauberwörter tippen (prost, flunky, mortal, mortadella, modern), fünfmal aufs Logo klicken. */
export function EasterEggs() {
  const [regen, setRegen] = useState<{ id: number; text: string } | null>(null);
  const [schaum, setSchaum] = useState(false);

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
