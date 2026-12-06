"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";

/**
 * Vollbild-Ansicht mit Zoom: Tippen/Klicken zoomt an die Stelle, ziehen verschiebt,
 * Mausrad und +/- zoomen stufenlos, Escape schließt.
 */
export function ZoomBild({ url, titel, schliessen, aktionen, seite }: { url: string; titel?: string; schliessen: () => void; aktionen?: React.ReactNode; seite?: React.ReactNode }) {
  const [z, setZ] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const ziehen = useRef<{ x: number; y: number; px: number; py: number; bewegt: boolean } | null>(null);
  const finger = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; z: number } | null>(null);

  useEffect(() => {
    const t = (e: KeyboardEvent) => {
      if (e.key === "Escape") schliessen();
      if ((e.target as HTMLElement)?.closest?.("input, textarea")) return;
      if (e.key === "+") zoom(z * 1.5); if (e.key === "-") zoom(z / 1.5);
    };
    window.addEventListener("keydown", t);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", t); document.body.style.overflow = ""; };
  });

  function zoom(neu: number, um?: { x: number; y: number }) {
    const n = Math.min(5, Math.max(1, neu));
    if (n === 1) { setZ(1); setPos({ x: 0, y: 0 }); return; }
    if (um) setPos((p) => ({ x: (p.x - um.x) * (n / z) + um.x, y: (p.y - um.y) * (n / z) + um.y }));
    else setPos((p) => ({ x: p.x * (n / z), y: p.y * (n / z) }));
    setZ(n);
  }
  const mitte = (e: { clientX: number; clientY: number }, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    return { x: e.clientX - (r.left + r.width / 2), y: e.clientY - (r.top + r.height / 2) };
  };

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={titel ?? "Foto"} className="fixed inset-0 z-[70] flex flex-col bg-black text-white">
      <div className="flex items-center justify-between gap-2 p-3">
        <p className="breit truncate">{titel}</p>
        <div className="flex shrink-0 gap-2">
          <Button size="sm" variant="outline" className="bg-white/15 text-white" aria-label="Verkleinern" onClick={() => zoom(z / 1.5)}>−</Button>
          <Button size="sm" variant="outline" className="bg-white/15 text-white" aria-label="Vergrößern" onClick={() => zoom(z * 1.5)}>+</Button>
          <Button size="sm" onClick={schliessen}>Schließen</Button>
        </div>
      </div>
      <div className={seite ? "flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden" : "flex min-h-0 flex-1 flex-col"}>
      <div
        className={`relative touch-none select-none overflow-hidden ${seite ? "min-h-[55vh] flex-1 lg:min-h-0" : "flex-1"}`}
        style={{ cursor: z > 1 ? "grab" : "zoom-in" }}
        onWheel={(e) => zoom(z * (e.deltaY < 0 ? 1.2 : 1 / 1.2), mitte(e, e.currentTarget))}
        onPointerDown={(e) => {
          finger.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          e.currentTarget.setPointerCapture(e.pointerId);
          if (finger.current.size === 2) { const [a, b] = [...finger.current.values()]; pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), z }; ziehen.current = null; }
          else ziehen.current = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y, bewegt: false };
        }}
        onPointerMove={(e) => {
          if (!finger.current.has(e.pointerId)) return;
          finger.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (pinch.current && finger.current.size === 2) {
            const [a, b] = [...finger.current.values()];
            const n = Math.min(5, Math.max(1, pinch.current.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.current.d));
            setZ(n); if (n === 1) setPos({ x: 0, y: 0 });
            return;
          }
          const d = ziehen.current;
          if (!d) return;
          if (Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) > 4) d.bewegt = true;
          if (z > 1) setPos({ x: d.px + e.clientX - d.x, y: d.py + e.clientY - d.y });
        }}
        onPointerUp={(e) => {
          finger.current.delete(e.pointerId);
          if (finger.current.size < 2) pinch.current = null;
          const d = ziehen.current;
          ziehen.current = null;
          if (d && !d.bewegt) { if (z > 1) zoom(1); else zoom(2.5, mitte(e, e.currentTarget)); }
        }}
        onPointerCancel={(e) => { finger.current.delete(e.pointerId); pinch.current = null; ziehen.current = null; }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={titel ?? ""} draggable={false} className="absolute inset-0 m-auto max-h-full max-w-full object-contain transition-transform duration-150 ease-out"
          style={{ transform: `translate(${pos.x}px, ${pos.y}px) scale(${z})` }} />
      </div>
      {seite && <aside className="shrink-0 border-t border-white/15 bg-[#151515] lg:w-[380px] lg:overflow-y-auto lg:border-l lg:border-t-0">{seite}</aside>}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2 p-3">
        <span className="mr-2 text-xs text-white/55">Tippen zum Zoomen, ziehen zum Verschieben</span>
        {aktionen}
      </div>
    </div>,
    document.body,
  );
}
