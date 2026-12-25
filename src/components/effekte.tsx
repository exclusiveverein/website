"use client";
import { useEffect, useRef, useState } from "react";
import { useBewegung } from "@/lib/bewegung";
import { cn } from "@/lib/utils";

const FARBEN = ["#e30009", "#ffffff", "#ffd23f", "#7a0006", "#ff4d4f"];

/** Konfetti über der Fläche des Elternelements (das braucht position: relative). Startet, sobald `an` wahr wird. */
export function Konfetti({ an, dauer = 3200, menge = 160 }: { an: boolean; dauer?: number; menge?: number }) {
  const bewegt = useBewegung();
  const leinwand = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = leinwand.current;
    if (!an || !bewegt || !c) return;
    const g = c.getContext("2d");
    if (!g) return;
    const r = c.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = r.width * dpr; c.height = r.height * dpr; g.scale(dpr, dpr);
    const teile = Array.from({ length: menge }, (_, i) => ({
      x: r.width * (0.15 + Math.random() * 0.7), y: r.height * 0.35 + Math.random() * 40,
      vx: (Math.random() - 0.5) * 9, vy: -6 - Math.random() * 9, w: 6 + Math.random() * 7, h: 4 + Math.random() * 6,
      dreh: Math.random() * 6, vd: (Math.random() - 0.5) * 0.35, farbe: FARBEN[i % FARBEN.length], form: i % 3,
    }));
    const start = performance.now();
    let id = 0;
    const bild = (t: number) => {
      const alter = t - start;
      g.clearRect(0, 0, r.width, r.height);
      for (const p of teile) {
        p.vy += 0.28; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.dreh += p.vd;
        g.save(); g.translate(p.x, p.y); g.rotate(p.dreh); g.globalAlpha = Math.max(0, 1 - Math.max(0, alter - dauer * 0.65) / (dauer * 0.35));
        g.fillStyle = p.farbe;
        if (p.form === 0) g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        else if (p.form === 1) { g.beginPath(); g.moveTo(-p.w / 2, p.h / 2); g.lineTo(0, -p.h / 2); g.lineTo(p.w / 2, p.h / 2); g.fill(); }
        else { g.fillRect(-p.w / 2, -1.5, p.w, 3); }
        g.restore();
      }
      if (alter < dauer) id = requestAnimationFrame(bild); else g.clearRect(0, 0, r.width, r.height);
    };
    id = requestAnimationFrame(bild);
    return () => cancelAnimationFrame(id);
  }, [an, bewegt, dauer, menge]);
  if (!bewegt) return null;
  return <canvas ref={leinwand} aria-hidden className="pointer-events-none absolute inset-0 z-30 h-full w-full" />;
}

/** Merkt sich Änderungen einer Zahl für kurze Zeit, z. B. um „+200“ aufsteigen zu lassen. */
export function useAenderungen(wert: number | undefined, dauer = 1400) {
  const [liste, setListe] = useState<{ id: number; d: number }[]>([]);
  const alt = useRef(wert), zaehler = useRef(0);
  useEffect(() => {
    const vorher = alt.current; alt.current = wert;
    if (vorher === undefined || wert === undefined || vorher === wert) return;
    const id = ++zaehler.current, d = wert - vorher;
    const t0 = setTimeout(() => setListe((l) => [...l.slice(-3), { id, d }]), 0);
    const t1 = setTimeout(() => setListe((l) => l.filter((x) => x.id !== id)), dauer);
    return () => { clearTimeout(t0); clearTimeout(t1); };
  }, [wert, dauer]);
  return liste;
}

/** Aufsteigende Zahl („+200“, „−33“) über einer Stelle. Das Elternelement braucht position: relative. */
export function FliegendeZahlen({ wert, einheit = "", className }: { wert: number | undefined; einheit?: string; className?: string }) {
  const bewegt = useBewegung();
  const liste = useAenderungen(wert);
  if (!bewegt) return null;
  return (
    <>
      {liste.map((x) => (
        <span key={x.id} aria-hidden className={cn("ani-hoch pointer-events-none absolute left-1/2 top-0 z-20 whitespace-nowrap font-black tabular-nums [text-shadow:0_2px_6px_rgba(0,0,0,.6)]", x.d > 0 ? "text-[#4dff88]" : "text-[#ff4d4f]", className)}>
          {x.d > 0 ? "+" : "−"}{Math.abs(x.d)}{einheit}
        </span>
      ))}
    </>
  );
}

/** Zahl, die zu ihrem neuen Wert hochzählt statt zu springen. */
export function ZaehlZahl({ wert, ms = 700 }: { wert: number; ms?: number }) {
  const bewegt = useBewegung();
  const [zeige, setZeige] = useState(wert);
  const von = useRef(wert);
  useEffect(() => {
    if (!bewegt) { const t = setTimeout(() => setZeige(wert), 0); von.current = wert; return () => clearTimeout(t); }
    const start = performance.now(), a = von.current;
    let id = 0;
    const f = (t: number) => {
      const k = Math.min(1, (t - start) / ms), e = 1 - (1 - k) ** 3;
      setZeige(Math.round(a + (wert - a) * e));
      if (k < 1) id = requestAnimationFrame(f); else von.current = wert;
    };
    id = requestAnimationFrame(f);
    return () => { cancelAnimationFrame(id); von.current = wert; };
  }, [wert, ms, bewegt]);
  return <>{zeige}</>;
}
