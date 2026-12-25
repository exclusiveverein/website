"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { miniDef, saatZufall, type MiniId } from "@/lib/kneipentour-spiele";
import { cn } from "@/lib/utils";

/* Minispiele der Kneipentour fürs Handy. Alle starten zur selben Zeit (Uhr der Leitung),
   Inhalte kommen aus der gemeinsamen Saat, gemeldet wird genau ein Ergebnis. */

type Props = { saat: number; start: number; jetzt: () => number; onFertig: (wert: number) => void };

/** Millisekunden seit dem Start (vorher negativ), etwa 30-mal pro Sekunde neu. */
function useUhr(start: number, jetzt: () => number) {
  const [t, setT] = useState(() => jetzt() - start);
  const uhr = useRef(jetzt);
  useEffect(() => { uhr.current = jetzt; });
  useEffect(() => {
    let id = 0, letzte = 0;
    const f = (zeit: number) => { if (zeit - letzte > 30) { letzte = zeit; setT(uhr.current() - start); } id = requestAnimationFrame(f); };
    id = requestAnimationFrame(f);
    return () => cancelAnimationFrame(id);
  }, [start]);
  return t;
}

/** Meldet genau einmal. */
function useEinmal(onFertig: (w: number) => void) {
  const fertig = useRef(false);
  return useCallback((w: number) => { if (fertig.current) return; fertig.current = true; onFertig(Math.round(w * 10) / 10); }, [onFertig]);
}

const Gross = ({ children, className }: { children: React.ReactNode; className?: string }) => <p className={cn("breit text-center text-[clamp(28px,9vw,64px)] leading-none", className)}>{children}</p>;
const Taste = ({ onDruck, children, className, disabled }: { onDruck: () => void; children: React.ReactNode; className?: string; disabled?: boolean }) => (
  <button type="button" disabled={disabled} onPointerDown={(e) => { e.preventDefault(); onDruck(); }}
    className={cn("kante grid touch-none select-none place-items-center font-semibold active:scale-95 disabled:opacity-40", className)}>{children}</button>
);

export function Minispiel({ id, ...p }: Props & { id: MiniId }) {
  const t = useUhr(p.start, p.jetzt);
  const def = miniDef(id);
  if (t < 0) {
    return (
      <div className="grid min-h-[340px] place-items-center gap-3 p-4 text-center">
        <p className="breit text-3xl">{def.name}</p>
        <p className="max-w-md text-white/90">{def.anleitung}</p>
        <p key={Math.ceil(-t / 1000)} className="ani-pop breit text-[clamp(60px,20vw,140px)] leading-none tabular-nums">{Math.ceil(-t / 1000)}</p>
      </div>
    );
  }
  const Spiel = { anstich: Anstich, zapfen: Zapfen, trommeln: Trommeln, stoppuhr: Stoppuhr, memory: Memory, deckel: Deckel, becher: Becher, farbsturz: Farbsturz }[id];
  return <div className="min-h-[340px]"><Spiel {...p} /></div>;
}

/* 1. Fass-Anstich: Reaktion */
function Anstich({ saat, start, jetzt, onFertig }: Props) {
  const t = useUhr(start, jetzt), melden = useEinmal(onFertig);
  const signal = 1500 + Math.floor(saatZufall(saat)() * 3000);
  const [ergebnis, setErgebnis] = useState<number | null>(null);
  useEffect(() => { if (t > 8500 && ergebnis === null) { const tm = setTimeout(() => { setErgebnis(3000); melden(3000); }, 0); return () => clearTimeout(tm); } }, [t, ergebnis, melden]);
  const tippen = () => {
    if (ergebnis !== null) return;
    const w = t < signal ? 2500 : t - signal;
    setErgebnis(w); melden(w);
  };
  const los = t >= signal;
  return (
    <Taste onDruck={tippen} className={cn("h-[340px] w-full text-white", ergebnis !== null ? "bg-[#2b2b2b]" : los ? "bg-[#1f9d4c]" : "bg-[#c8000a]")}>
      {ergebnis !== null ? <span><Gross>{ergebnis >= 2500 ? "Zu früh!" : `${Math.round(ergebnis)} ms`}</Gross><span className="mt-2 block">Warte auf die anderen.</span></span>
        : los ? <Gross>Jetzt!</Gross> : <span><Gross>Warten …</Gross><span className="mt-2 block">Erst bei Grün tippen.</span></span>}
    </Taste>
  );
}

/* 2. Zapfmeister: halten und am Strich loslassen */
function Zapfen({ saat, start, jetzt, onFertig }: Props) {
  const t = useUhr(start, jetzt), melden = useEinmal(onFertig);
  const ziel = 0.6 + saatZufall(saat)() * 0.28;
  const [halt, setHalt] = useState<number | null>(null);
  const [stand, setStand] = useState<number | null>(null);
  const fuell = halt !== null && stand === null ? Math.min(1.08, ((t - halt) / 1000) * 0.32 * (1 + (t - halt) / 9000)) : stand ?? 0;
  useEffect(() => {
    if (stand !== null) return;
    if ((halt !== null && fuell >= 1.08) || (halt === null && t > 11000)) { const tm = setTimeout(() => { setStand(Math.min(fuell, 1.08)); melden(100); }, 0); return () => clearTimeout(tm); }
  }, [fuell, halt, stand, t, melden]);
  const loslassen = () => {
    if (halt === null || stand !== null) return;
    setStand(fuell); melden(fuell > 1 ? 100 : Math.abs(fuell - ziel) * 100);
  };
  return (
    <div className="grid place-items-center gap-3 p-3">
      <div className="relative h-[230px] w-[130px] overflow-hidden border-4 border-white/80 border-t-0 bg-white/5 [clip-path:polygon(0_0,100%_0,90%_100%,10%_100%)]">
        <div className="absolute inset-x-0 bottom-0 bg-[#ffb000]" style={{ height: `${Math.min(100, fuell * 100)}%` }}>
          <div className="absolute inset-x-0 top-0 h-3 bg-white/90" />
        </div>
        <div className="absolute inset-x-0 border-t-4 border-dashed border-[#e30009]" style={{ bottom: `${ziel * 100}%` }} />
      </div>
      {stand !== null ? <p className="font-semibold">{stand > 1 ? "Übergelaufen!" : `${(Math.abs(stand - ziel) * 100).toFixed(1)} daneben. Warte auf die anderen.`}</p> : (
        <button type="button" onPointerDown={(e) => { e.preventDefault(); if (halt === null) setHalt(t); }} onPointerUp={loslassen} onPointerLeave={loslassen} onPointerCancel={loslassen}
          className="kante brand h-20 w-full max-w-xs touch-none select-none text-xl font-semibold">{halt === null ? "Gedrückt halten" : "Loslassen am Strich!"}</button>
      )}
    </div>
  );
}

/* 3. Tischtrommeln: so oft wie möglich tippen */
function Trommeln({ start, jetzt, onFertig }: Props) {
  const t = useUhr(start, jetzt), melden = useEinmal(onFertig);
  const [n, setN] = useState(0);
  const zaehler = useRef(0);
  const vorbei = t >= 6000;
  useEffect(() => { if (vorbei) melden(zaehler.current); }, [vorbei, melden]);
  return (
    <Taste disabled={vorbei} onDruck={() => { if (!vorbei) { zaehler.current++; setN(zaehler.current); } }} className="brand h-[340px] w-full text-white">
      <span><Gross key={n} className="ani-pop">{n}</Gross><span className="mt-3 block text-lg">{vorbei ? "Fertig! Warte auf die anderen." : `noch ${Math.max(0, 6 - t / 1000).toFixed(1)} s, tippen!`}</span></span>
    </Taste>
  );
}

/* 4. Blind gestoppt: Zielzeit ohne Uhr treffen */
function Stoppuhr({ saat, start, jetzt, onFertig }: Props) {
  const t = useUhr(start, jetzt), melden = useEinmal(onFertig);
  const ziel = Math.round((3 + saatZufall(saat)() * 4) * 10) * 100;
  const [stopp, setStopp] = useState<number | null>(null);
  useEffect(() => { if (stopp === null && t > 13500) { const tm = setTimeout(() => { setStopp(t); melden(14000); }, 0); return () => clearTimeout(tm); } }, [t, stopp, melden]);
  const sichtbar = t < 1500 || stopp !== null;
  return (
    <div className="grid gap-4 p-3">
      <p className="text-center font-semibold">Ziel: {(ziel / 1000).toFixed(2)} Sekunden</p>
      <Gross className="tabular-nums">{sichtbar ? ((stopp ?? t) / 1000).toFixed(2) : "?.??"}</Gross>
      {stopp !== null ? <p className="text-center font-semibold">{(Math.abs(stopp - ziel) / 1000).toFixed(2)} s daneben. Warte auf die anderen.</p>
        : <Taste onDruck={() => { setStopp(t); melden(Math.abs(t - ziel)); }} className="brand h-32 w-full text-2xl text-white">Stopp</Taste>}
    </div>
  );
}

/* 5. Bierdeckel-Memory: Reihenfolge nachtippen */
const DECKEL = [{ farbe: "#e30009", name: "Rot" }, { farbe: "#f2efe6", name: "Weiß" }, { farbe: "#ffb000", name: "Gold" }, { farbe: "#1f5fc4", name: "Blau" }];
function Memory({ saat, start, jetzt, onFertig }: Props) {
  const t = useUhr(start, jetzt), melden = useEinmal(onFertig);
  const [folge] = useState(() => { const z = saatZufall(saat); return Array.from({ length: 40 }, () => Math.floor(z() * 4)); });
  const [laenge, setLaenge] = useState(3);
  const [eingabe, setEingabe] = useState<number[]>([]);
  const [zeigtAb, setZeigtAb] = useState(0);
  const [vorbei, setVorbei] = useState<number | null>(null);
  const SCHRITT = 650;
  const zeigt = t - zeigtAb < laenge * SCHRITT + 300;
  const leuchtet = zeigt && t - zeigtAb >= 300 ? Math.floor((t - zeigtAb - 300) / SCHRITT) : -1;
  const aktiv = leuchtet >= 0 && (t - zeigtAb - 300) % SCHRITT < SCHRITT - 180 ? folge[leuchtet] : null;
  useEffect(() => { if (vorbei === null && t > 58000) { const tm = setTimeout(() => { setVorbei(laenge - 1); melden(laenge - 1); }, 0); return () => clearTimeout(tm); } }, [t, vorbei, laenge, melden]);
  const tippen = (k: number) => {
    if (zeigt || vorbei !== null) return;
    const neu = [...eingabe, k];
    if (folge[neu.length - 1] !== k) { setVorbei(laenge - 1); melden(laenge - 1); return; }
    if (neu.length === laenge) { setLaenge(laenge + 1); setEingabe([]); setZeigtAb(t + 500); }
    else setEingabe(neu);
  };
  return (
    <div className="grid gap-3 p-3">
      <p className="text-center font-semibold">{vorbei !== null ? `Geschafft: ${vorbei} Deckel. Warte auf die anderen.` : zeigt ? `Merken: ${laenge} Deckel` : `Nachtippen: ${eingabe.length} von ${laenge}`}</p>
      <div className="mx-auto grid w-full max-w-xs grid-cols-2 gap-3">
        {DECKEL.map((d, k) => (
          <Taste key={k} disabled={zeigt || vorbei !== null} onDruck={() => tippen(k)} className={cn("aspect-square rounded-full! text-black [clip-path:none]", aktiv === k ? "scale-105 ring-8 ring-white" : "opacity-75")}>
            <span className="block size-full rounded-full" style={{ background: d.farbe, boxShadow: aktiv === k ? `0 0 40px ${d.farbe}` : undefined }} aria-label={d.name} />
          </Taste>
        ))}
      </div>
    </div>
  );
}

/* 6. Deckel zählen: Kopfrechnen mit vier Antworten */
function Deckel({ saat, start, jetzt, onFertig }: Props) {
  const t = useUhr(start, jetzt), melden = useEinmal(onFertig);
  const [aufgaben] = useState(() => {
    const z = saatZufall(saat);
    return Array.from({ length: 80 }, () => {
      const mal = z() < 0.4, a = mal ? 2 + Math.floor(z() * 8) : 3 + Math.floor(z() * 30), b = mal ? 2 + Math.floor(z() * 8) : 2 + Math.floor(z() * 25);
      const r = mal ? a * b : a + b;
      const falsch = new Set<number>();
      while (falsch.size < 3) { const d = (1 + Math.floor(z() * (mal ? 8 : 5))) * (z() < 0.5 ? -1 : 1); if (r + d > 0) falsch.add(r + d); }
      const antw = [r, ...falsch].sort(() => z() - 0.5);
      return { text: `${a} ${mal ? "×" : "+"} ${b}`, r, antw };
    });
  });
  const [nr, setNr] = useState(0);
  const [punkte, setPunkte] = useState(0);
  const [blitz, setBlitz] = useState<"ok" | "falsch" | null>(null);
  const vorbei = t >= 20000;
  useEffect(() => { if (vorbei) melden(punkte); }, [vorbei, punkte, melden]);
  const q = aufgaben[nr % aufgaben.length];
  return (
    <div className="grid gap-3 p-3">
      <p className="flex justify-between font-semibold"><span>{punkte} Punkte</span><span className="tabular-nums">{Math.max(0, 20 - t / 1000).toFixed(0)} s</span></p>
      {vorbei ? <Gross>{punkte} Punkte</Gross> : (
        <>
          <Gross key={nr} className={cn("ani-pop", blitz === "falsch" && "text-[#ff4d4f]")}>{q.text}</Gross>
          <div className="grid grid-cols-2 gap-2">
            {q.antw.map((x) => <Taste key={x} onDruck={() => { const ok = x === q.r; setPunkte((p) => p + (ok ? 1 : -1)); setBlitz(ok ? "ok" : "falsch"); setNr((n) => n + 1); }} className="h-20 bg-white/15 text-3xl tabular-nums">{x}</Taste>)}
          </div>
        </>
      )}
      {vorbei && <p className="text-center">Warte auf die anderen.</p>}
    </div>
  );
}

/* 7. Becherspiel: Kronkorken unter dem Becher verfolgen */
function Becher({ saat, start, jetzt, onFertig }: Props) {
  const t = useUhr(start, jetzt), melden = useEinmal(onFertig);
  const [plan] = useState(() => {
    const z = saatZufall(saat);
    return [0, 1, 2].map((d) => ({ unter: Math.floor(z() * 3), tausch: Array.from({ length: 5 + d * 2 }, () => { const a = Math.floor(z() * 3); let b = Math.floor(z() * 3); if (b === a) b = (a + 1) % 3; return [a, b] as [number, number]; }), takt: 520 - d * 110 }));
  });
  const [durchgang, setDurchgang] = useState(0);
  const [ab, setAb] = useState(0);
  const [richtig, setRichtig] = useState(0);
  const [gewaehlt, setGewaehlt] = useState<number | null>(null);
  const [zeit, setZeit] = useState(0);
  const [vorbei, setVorbei] = useState(false);
  const p = plan[Math.min(durchgang, 2)];
  const zeigen = 1200, misch = p.tausch.length * p.takt, lokal = t - ab;
  // Positionen der Becher (Becher k steht an Platz pos[k]); während des Mischens wird zwischen Plätzen geglitten
  const pos = [0, 1, 2], schritte = Math.max(0, Math.min(p.tausch.length, Math.floor((lokal - zeigen) / p.takt)));
  for (let k = 0; k < schritte; k++) { const [a, b] = p.tausch[k]; const ia = pos.indexOf(a), ib = pos.indexOf(b); [pos[ia], pos[ib]] = [pos[ib], pos[ia]]; }
  const anteil = lokal > zeigen && schritte < p.tausch.length ? ((lokal - zeigen) % p.takt) / p.takt : 0;
  const lage = pos.map((platz) => {
    if (!anteil) return platz;
    const [a, b] = p.tausch[schritte];
    if (platz === a) return a + (b - a) * (0.5 - Math.cos(anteil * Math.PI) / 2);
    if (platz === b) return b + (a - b) * (0.5 - Math.cos(anteil * Math.PI) / 2);
    return platz;
  });
  const darf = lokal > zeigen + misch && gewaehlt === null && !vorbei;
  const sichtbar = lokal < zeigen || gewaehlt !== null;
  useEffect(() => { if (!vorbei && t > 39000) { const tm = setTimeout(() => { setVorbei(true); melden(richtig * 1000 + Math.max(0, 999 - Math.round(zeit / 30))); }, 0); return () => clearTimeout(tm); } }, [t, vorbei, richtig, zeit, melden]);
  const waehlen = (k: number) => {
    if (!darf) return;
    const ok = k === p.unter, r2 = richtig + (ok ? 1 : 0), z2 = zeit + (lokal - zeigen - misch);
    setGewaehlt(k); setRichtig(r2); setZeit(z2);
    setTimeout(() => {
      if (durchgang >= 2) { setVorbei(true); melden(r2 * 1000 + Math.max(0, 999 - Math.round(z2 / 30))); return; }
      setDurchgang(durchgang + 1); setGewaehlt(null); setAb(jetzt() - start);
    }, 1100);
  };
  return (
    <div className="grid gap-4 p-3">
      <p className="text-center font-semibold">{vorbei ? `${richtig} von 3 richtig. Warte auf die anderen.` : `Durchgang ${Math.min(durchgang, 2) + 1} von 3 · ${richtig} richtig`}</p>
      <div className="relative mx-auto h-44 w-full max-w-sm">
        {[0, 1, 2].map((k) => (
          <button key={k} type="button" disabled={!darf} onClick={() => waehlen(k)} aria-label={`Becher ${k + 1}`}
            className="absolute bottom-0 h-36 w-[30%] touch-none" style={{ left: `${lage[k] * 35}%` }}>
            {sichtbar && k === p.unter && <span className="absolute bottom-1 left-1/2 size-8 -translate-x-1/2 rounded-full border-4 border-[#ffb000] bg-[#7a0006]" />}
            <span className={cn("absolute inset-x-0 bottom-0 h-32 bg-gradient-to-b from-[#e30009] to-[#7a0006] [clip-path:polygon(15%_0,85%_0,100%_100%,0_100%)] transition-transform", sichtbar && "-translate-y-14", gewaehlt === k && (k === p.unter ? "ring-4 ring-[#3ddc84]" : "ring-4 ring-white"))} />
          </button>
        ))}
      </div>
      <p className="text-center text-sm">{darf ? "Wo liegt der Kronkorken?" : lokal < zeigen ? "Gut hinschauen …" : gewaehlt === null && !vorbei ? "Mischen …" : gewaehlt === p.unter ? "Richtig!" : gewaehlt !== null ? "Leider nicht." : ""}</p>
    </div>
  );
}

/* 8. Farbsturz: Farbe des Wortes, nicht das Wort */
const FARBEN = [{ name: "Rot", wert: "#ff3b3b" }, { name: "Blau", wert: "#4d8dff" }, { name: "Gelb", wert: "#ffd23f" }, { name: "Grün", wert: "#3ddc84" }];
function Farbsturz({ saat, start, jetzt, onFertig }: Props) {
  const t = useUhr(start, jetzt), melden = useEinmal(onFertig);
  const [aufgaben] = useState(() => { const z = saatZufall(saat); return Array.from({ length: 120 }, () => { const w = Math.floor(z() * 4); let f = Math.floor(z() * 4); if (f === w && z() < 0.75) f = (f + 1 + Math.floor(z() * 3)) % 4; return { wort: w, farbe: f }; }); });
  const [nr, setNr] = useState(0);
  const [punkte, setPunkte] = useState(0);
  const vorbei = t >= 20000;
  useEffect(() => { if (vorbei) melden(punkte); }, [vorbei, punkte, melden]);
  const q = aufgaben[nr % aufgaben.length];
  return (
    <div className="grid gap-4 p-3">
      <p className="flex justify-between font-semibold"><span>{punkte} Punkte</span><span className="tabular-nums">{Math.max(0, 20 - t / 1000).toFixed(0)} s</span></p>
      {vorbei ? <><Gross>{punkte} Punkte</Gross><p className="text-center">Warte auf die anderen.</p></> : (
        <>
          <Gross key={nr} className="ani-pop" ><span style={{ color: FARBEN[q.farbe].wert }}>{FARBEN[q.wort].name}</span></Gross>
          <div className="grid grid-cols-2 gap-2">
            {FARBEN.map((f, k) => <Taste key={f.name} onDruck={() => { setPunkte((p) => p + (k === q.farbe ? 1 : -1)); setNr((n) => n + 1); }} className="h-20 bg-white/10 text-xl"><span className="flex items-center gap-2"><span className="size-6" style={{ background: f.wert }} />{f.name}</span></Taste>)}
          </div>
        </>
      )}
    </div>
  );
}
