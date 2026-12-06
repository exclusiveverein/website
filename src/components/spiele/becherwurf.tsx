"use client";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { lesen, schreiben } from "@/lib/rekord";

// Pyramide 4-3-2-1 von oben, Koordinaten in einem 300 x 230 Feld
const R = 15;
const START = (() => {
  const b: { x: number; y: number }[] = [];
  for (let reihe = 0; reihe < 4; reihe++) for (let i = 0; i <= 3 - reihe; i++) b.push({ x: 150 + (i - (3 - reihe) / 2) * 2 * R * 1.05, y: 40 + reihe * R * 1.8 });
  return b;
})();
type Phase = "zielen" | "kraft" | "flug" | "fertig";

/** Becherwurf: erst Richtung, dann Kraft stoppen. Zehn Becher, möglichst wenige Würfe. */
export function Becherwurf() {
  const [becher, setBecher] = useState(START);
  const [phase, setPhase] = useState<Phase>("zielen");
  const [x, setX] = useState(150);
  const [kraft, setKraft] = useState(0);
  const [ball, setBall] = useState<{ x: number; y: number } | null>(null);
  const [wuerfe, setWuerfe] = useState(0);
  const [meldung, setMeldung] = useState("Tippe aufs Feld, um die Richtung festzulegen.");
  const [rekord, setRekord] = useState<number | null>(null);
  const t0 = useRef(0);

  useEffect(() => { const t = setTimeout(() => setRekord(lesen("becherwurf")), 0); return () => clearTimeout(t); }, []);
  useEffect(() => {
    if (phase !== "zielen" && phase !== "kraft") return;
    let id = 0;
    const tick = (t: number) => {
      if (!t0.current) t0.current = t;
      const s = (t - t0.current) / 1000;
      if (phase === "zielen") setX(150 + Math.sin(s * 2.6) * 120);
      else setKraft((Math.sin(s * 3.2 - Math.PI / 2) + 1) / 2);
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(id); t0.current = 0; };
  }, [phase]);

  function tippen() {
    if (phase === "zielen") { setPhase("kraft"); setMeldung("Jetzt die Kraft stoppen."); return; }
    if (phase !== "kraft") return;
    const ziel = { x: x + (Math.random() - 0.5) * 8, y: 185 - kraft * 175 + (Math.random() - 0.5) * 8 };
    setPhase("flug"); setBall(ziel); setWuerfe((w) => w + 1);
    setTimeout(() => {
      const treffer = becher.findIndex((b) => Math.hypot(b.x - ziel.x, b.y - ziel.y) < R * 0.85);
      const rest = treffer >= 0 ? becher.filter((_, i) => i !== treffer) : becher;
      setBecher(rest); setBall(null);
      if (!rest.length) {
        const w = wuerfe + 1;
        const neu = rekord === null || w < rekord;
        if (neu) { schreiben("becherwurf", w); setRekord(w); }
        setPhase("fertig"); setMeldung(`Alle Becher in ${w} Würfen${neu ? ". Neuer Rekord!" : "."}`);
      } else {
        setPhase("zielen");
        setMeldung(treffer >= 0 ? ["Treffer! Schluck für die anderen.", "Drin!", "Sauber versenkt."][Math.floor(Math.random() * 3)] : ziel.y < 20 ? "Zu weit." : ziel.y > 110 ? "Zu kurz." : "Daneben.");
      }
    }, 450);
  }
  const neu = () => { setBecher(START); setWuerfe(0); setPhase("zielen"); setMeldung("Tippe aufs Feld, um die Richtung festzulegen."); };

  return (
    <div>
      <button type="button" onClick={tippen} aria-label="Werfen" className="block w-full touch-manipulation" disabled={phase === "flug" || phase === "fertig"}>
        <svg viewBox="0 0 300 230" className="kante w-full bg-[#14301f]">
          <rect x="20" y="8" width="260" height="214" fill="#1b3d29" stroke="#fff" strokeOpacity=".25" />
          <line x1="150" y1="8" x2="150" y2="222" stroke="#fff" strokeOpacity=".15" strokeDasharray="4 6" />
          {becher.map((b, i) => (
            <g key={`${b.x}-${b.y}-${i}`}>
              <circle cx={b.x + 2} cy={b.y + 3} r={R} fill="#000" opacity=".35" />
              <circle cx={b.x} cy={b.y} r={R} fill="#d40000" stroke="#7a0006" strokeWidth="2" />
              <circle cx={b.x} cy={b.y} r={R * 0.72} fill="#e9b23a" />
            </g>
          ))}
          {phase === "zielen" && <line x1={x} y1="215" x2={x} y2="20" stroke="#fff" strokeOpacity=".6" strokeDasharray="3 5" />}
          {phase === "kraft" && <><line x1={x} y1="215" x2={x} y2={185 - kraft * 175} stroke="#fff" strokeWidth="2" /><circle cx={x} cy={185 - kraft * 175} r="4" fill="none" stroke="#fff" /></>}
          {ball && <circle cx={ball.x} cy={ball.y} r="6" fill="#fff" />}
          {!ball && phase !== "fertig" && <circle cx={x} cy="215" r="6" fill="#fff" />}
        </svg>
      </button>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
        <p role="status" className="font-semibold">{meldung}</p>
        <p className="text-muted tabular-nums">Würfe {wuerfe} · Becher {becher.length}{rekord !== null && ` · Rekord ${rekord}`}</p>
      </div>
      {phase === "fertig" && <Button size="sm" className="mt-2" onClick={neu}>Neues Spiel</Button>}
    </div>
  );
}
