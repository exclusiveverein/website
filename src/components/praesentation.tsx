"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "@fontsource-variable/space-grotesk/wght.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/600.css";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { db } from "@/lib/supabase";

type Daten = { ok: boolean; fehler?: string; titel?: string | null; stand?: string; css?: string; folien?: string[] };

// Kleines Logo für die Fußzeile der Folien (in der Datenbank steht nur der Platzhalter {{LOGO}}).
const LOGO = `<svg width="42" height="28" viewBox="80 50 1255 850" aria-hidden="true"><defs><linearGradient id="pr" gradientUnits="userSpaceOnUse" x1="784" y1="0" x2="1323" y2="0"><stop offset="0" stop-color="#7A0000"/><stop offset="1" stop-color="#E8000B"/></linearGradient><linearGradient id="px" gradientUnits="userSpaceOnUse" x1="533" y1="631" x2="878" y2="321"><stop offset="0" stop-color="#7A0000"/><stop offset="1" stop-color="#E8000B"/></linearGradient></defs><path d="M91 148 L243 60 L630 284 L478 372 L243 236 L243 372 L437 483 L285 571 L243 547 L243 716 L478 581 L630 669 L243 892 L91 804 Z" fill="#F4F3F0"/><path d="M784 284 L1171 60 L1323 148 L1323 804 L1171 892 L784 669 L936 581 L1171 716 L1171 236 L936 372 Z" fill="url(#pr)"/><path d="M533 370 L616 321 L705 410 L794 321 L878 370 L771 476 L878 583 L794 631 L705 542 L616 631 L533 583 L639 476 Z" fill="url(#px)"/></svg>`;
const RAHMEN = "section{position:relative;width:1920px;height:1080px;box-sizing:border-box;overflow:hidden}*,*::before,*::after{box-sizing:border-box}";

/** Eine Folie im Shadow DOM, auf 1920×1080 gerechnet und in den Behälter eingepasst. */
function Folie({ html }: { html: string }) {
  const rahmen = useRef<HTMLDivElement>(null);
  const buehne = useRef<HTMLDivElement>(null);
  const schatten = useRef<ShadowRoot | null>(null);
  const [mass, setMass] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = rahmen.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setMass({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    const el = buehne.current;
    if (!el) return;
    schatten.current ??= el.attachShadow({ mode: "open" });
    schatten.current.innerHTML = html;
  }, [html]);
  const massstab = Math.min(mass.w / 1920, mass.h / 1080) || 0.0001;
  const links = (mass.w - 1920 * massstab) / 2, oben = (mass.h - 1080 * massstab) / 2;
  return (
    <div ref={rahmen} className="absolute inset-0">
      <div ref={buehne} style={{ width: 1920, height: 1080, transform: `scale(${massstab})`, transformOrigin: "top left", position: "absolute", top: oben, left: links }} />
    </div>
  );
}

/** Aktuelle Präsentation (z. B. zur Jahreshauptversammlung), Folien als HTML aus privat.praesentation. */
export function Praesentation() {
  const [d, setD] = useState<Daten | null>(null);
  const [nr, setNr] = useState(0);
  const huelle = useRef<HTMLDivElement>(null);
  // Ersatz-Vollbild, wenn der Browser kein echtes kann (auf dem iPhone geht das Vollbild nur für Videos, auch in Chrome)
  const [ersatz, setErsatz] = useState(false);
  const [echt, setEcht] = useState(false);

  useEffect(() => {
    db.rpc("praesentation").then(({ data, error }) => setD(error ? { ok: false, fehler: "Präsentation konnte nicht geladen werden" } : (data as Daten)));
  }, []);

  const anzahl = d?.folien?.length ?? 0;
  const html = anzahl ? `<style>${(d?.css ?? "").replaceAll("'Space Grotesk'", "'Space Grotesk Variable','Space Grotesk'")}${RAHMEN}</style>${(d?.folien?.[nr] ?? "").replaceAll("{{LOGO}}", LOGO)}` : "";

  const gehe = useCallback((schritt: number) => setNr((n) => Math.min(anzahl - 1, Math.max(0, n + schritt))), [anzahl]);
  const vollbild = async () => {
    const el = huelle.current as (HTMLDivElement & { webkitRequestFullscreen?: () => void }) | null;
    if (!el) return;
    if (document.fullscreenElement) { void document.exitFullscreen(); return; }
    try {
      if (el.requestFullscreen) await el.requestFullscreen();
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
      else setErsatz(true);
    } catch { setErsatz(true); }
  };

  useEffect(() => {
    const f = () => setEcht(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", f);
    document.addEventListener("webkitfullscreenchange", f);
    return () => { document.removeEventListener("fullscreenchange", f); document.removeEventListener("webkitfullscreenchange", f); };
  }, []);

  // Ersatz-Vollbild: Seite darunter nicht scrollen, Pfeiltasten blättern, Esc schließt
  useEffect(() => {
    if (!ersatz) return;
    const alt = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const taste = (e: KeyboardEvent) => {
      if (e.key === "Escape") setErsatz(false);
      if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); gehe(1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); gehe(-1); }
    };
    document.addEventListener("keydown", taste);
    return () => { document.body.style.overflow = alt; document.removeEventListener("keydown", taste); };
  }, [ersatz, gehe]);

  if (!d) return <Card title="Präsentation"><p className="text-muted">Lädt …</p></Card>;
  if (!d.ok) return <Card title="Präsentation"><p className="text-muted">{d.fehler ?? "Präsentation konnte nicht geladen werden"}</p></Card>;
  if (!d.titel || !anzahl) return null;

  const stand = d.stand ? new Date(d.stand).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";

  return (
    <Card title={`Präsentation ${d.titel}`}>
      <p className="mb-3 text-sm text-muted">Aktueller Stand vom {stand} Uhr. Platzhalter in eckigen Klammern werden bis zur Versammlung ausgefüllt.</p>
      <div
        ref={huelle}
        tabIndex={0}
        role="region"
        aria-roledescription="Präsentation"
        aria-label={`Folie ${nr + 1} von ${anzahl}`}
        onKeyDown={(e) => { if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); gehe(1); } if (e.key === "ArrowLeft") { e.preventDefault(); gehe(-1); } }}
        onClick={(e) => { if (!echt) return; const r = e.currentTarget.getBoundingClientRect(); gehe(e.clientX - r.left > r.width / 3 ? 1 : -1); }}
        className="kante relative w-full overflow-hidden bg-[#161616] outline-none focus-visible:ring-2 focus-visible:ring-primary"
        style={{ aspectRatio: "16 / 9" }}
      >
        {!ersatz && <Folie html={html} />}
      </div>
      {ersatz && createPortal(
        <div role="dialog" aria-modal="true" aria-label={`Präsentation, Folie ${nr + 1} von ${anzahl}`} className="fixed inset-0 z-[200] h-dvh w-screen bg-black"
          onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); gehe(e.clientX - r.left > r.width / 3 ? 1 : -1); }}>
          <Folie html={html} />
          <button type="button" onClick={(e) => { e.stopPropagation(); setErsatz(false); }} className="kante kante-s absolute right-3 top-3 z-10 bg-white px-3 py-2 text-sm font-semibold text-black">Schließen</button>
          <span className="pointer-events-none absolute bottom-3 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap bg-black/70 px-2 py-1 text-xs tabular-nums text-white">Folie {nr + 1} von {anzahl} · rechts tippen weiter, links zurück</span>
        </div>,
        document.body,
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm tabular-nums text-muted">Folie {nr + 1} von {anzahl}</span>
        <span className="flex gap-2">
          <Button size="sm" variant="outline" disabled={nr === 0} onClick={() => gehe(-1)} aria-label="Vorherige Folie">Zurück</Button>
          <Button size="sm" variant="outline" disabled={nr === anzahl - 1} onClick={() => gehe(1)} aria-label="Nächste Folie">Weiter</Button>
          <Button size="sm" onClick={() => void vollbild()}>Vollbild</Button>
        </span>
      </div>
    </Card>
  );
}
