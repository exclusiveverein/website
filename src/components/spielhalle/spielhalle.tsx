"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { SPIELE, spielDef, type SpielDef, type SpielId, type Taste } from "@/lib/spielhalle";
import { ruhe, STUFEN, type Automat, type Eingabe, type Stufe } from "@/lib/spielhalle/typen";
import { useBewegung } from "@/lib/bewegung";
import { spielName, useSpielTitel } from "@/lib/inhalte";
import { db } from "@/lib/supabase";
import { cn } from "@/lib/utils";

type Eintrag = { name: string; punkte: number; ich: boolean };
type Liste = Record<string, Eintrag[]>;
const STUFE_NAME: Record<Stufe, string> = { leicht: "Leicht", mittel: "Mittel", schwer: "Schwer" };

/** Gewählte Stufe, gemerkt im Browser und zwischen Automat und Bestenliste abgeglichen. */
function useStufe(): [Stufe, (s: Stufe) => void] {
  const [stufe, setStufe] = useState<Stufe>("mittel");
  useEffect(() => {
    const lesen = () => { try { const s = localStorage.getItem("spielhalle-stufe") as Stufe | null; if (s && STUFEN.includes(s)) setStufe(s); } catch { /* egal */ } };
    const t = setTimeout(lesen, 0);
    window.addEventListener("spielhalle-stufe", lesen);
    return () => { clearTimeout(t); window.removeEventListener("spielhalle-stufe", lesen); };
  }, []);
  const setzen = useCallback((s: Stufe) => {
    setStufe(s);
    try { localStorage.setItem("spielhalle-stufe", s); } catch { /* egal */ }
    window.dispatchEvent(new Event("spielhalle-stufe"));
  }, []);
  return [stufe, setzen];
}

/** /spielhalle: sechs Automaten, gemeinsame Bestenliste. */
export function SpielhalleSeite() {
  const [gewaehlt, setGewaehlt] = useState<SpielDef | null>(null);
  useSpielTitel(gewaehlt?.id ?? null, gewaehlt?.name ?? "Spielhalle");
  const [liste, setListe] = useState<Liste>({});
  const laden = useCallback(async () => {
    const { data } = await db.rpc("spielhalle_bestenliste");
    const r = data as { ok: boolean; liste?: Liste } | null;
    if (r?.ok) setListe(r.liste ?? {});
  }, []);
  useEffect(() => {
    const t = setTimeout(() => { setGewaehlt(spielDef(new URLSearchParams(location.search).get("spiel"))); void laden(); }, 0);
    return () => clearTimeout(t);
  }, [laden]);
  const waehlen = (d: SpielDef | null) => {
    const u = new URL(location.href); u.search = d ? `?spiel=${d.id}` : ""; history.replaceState(null, "", u);
    setGewaehlt(d); window.scrollTo({ top: 0 });
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 md:px-8">
      {gewaehlt ? (
        <>
          <button type="button" onClick={() => waehlen(null)} className="mb-4 text-sm font-semibold underline underline-offset-4">Zurück zur Spielhalle</button>
          <h1 className="breit text-[clamp(30px,5vw,52px)] leading-none">{spielName(gewaehlt.id, gewaehlt.name)}</h1>
          <p className="mt-2 max-w-prose text-muted">{gewaehlt.text}</p>
          <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
            <AutomatSpiel key={gewaehlt.id} def={gewaehlt} onEingetragen={laden} />
            <Bestenliste spiel={gewaehlt.id} liste={liste} />
          </div>
        </>
      ) : (
        <>
          <h1 className="breit text-[clamp(36px,6vw,64px)] leading-none">Spielhalle</h1>
          <p className="mt-3 mb-8 max-w-prose text-muted">Sechs Automaten für zwischendurch, am Rechner mit Tastatur oder am Handy mit den Knöpfen unter dem Spiel. Jede Runde landet in der Bestenliste des Vereins.</p>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SPIELE.map((d) => {
              const erster = STUFEN.map((st) => ({ st, e: liste[`${d.id}:${st}`]?.[0] })).filter((x) => x.e).reverse()[0];
              return (
                <li key={d.id}>
                  <button type="button" onClick={() => waehlen(d)} className="kante group grid h-full w-full gap-3 bg-black p-4 text-left text-white outline-none focus-visible:ring-2 focus-visible:ring-primary">
                    <Vorschau def={d} />
                    <span>
                      <span className="breit block text-xl group-hover:underline group-hover:underline-offset-4">{spielName(d.id, d.name)}</span>
                    </span>
                    <span className="text-sm text-white/85">{d.text}</span>
                    <span className="text-sm font-semibold">{erster ? `Rekord ${STUFE_NAME[erster.st]}: ${erster.e!.punkte} von ${erster.e!.name}` : "Noch kein Rekord"}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

/** Standbild des Spiels als Vorschau auf der Karte. */
function Vorschau({ def }: { def: SpielDef }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const s = def.neu("mittel");
    c.width = s.breite; c.height = s.hoehe;
    const g = c.getContext("2d");
    if (!g) return;
    for (let i = 0; i < 40; i++) s.schritt(1 / 60, ruhe());
    s.zeichnen(g);
  }, [def]);
  return <canvas ref={ref} aria-hidden className="aspect-[4/3] w-full bg-black object-contain" />;
}

function Bestenliste({ spiel, liste }: { spiel: SpielId; liste: Liste }) {
  // folgt der Stufe am Automaten; ein Reiter hier schaut nur rein, ohne die Stufe zum Spielen zu ändern
  const [gewaehlt] = useStufe();
  const [blick, setBlick] = useState<{ bei: Stufe; st: Stufe } | null>(null);
  const stufe = blick && blick.bei === gewaehlt ? blick.st : gewaehlt;
  const setStufe = (st: Stufe) => setBlick({ bei: gewaehlt, st });
  const eintraege = liste[`${spiel}:${stufe}`] ?? [];
  return (
    <section className="kante bg-card p-4">
      <h2 className="breit mb-2 text-lg">Bestenliste</h2>
      <div role="tablist" aria-label="Stufe" className="mb-3 flex gap-1">
        {STUFEN.map((st) => (
          <button key={st} type="button" role="tab" aria-selected={stufe === st} onClick={() => setStufe(st)}
            className={cn("kante kante-s px-2.5 py-1 text-xs font-semibold", stufe === st ? "bg-foreground text-background" : "bg-foreground/[.06]")}>{STUFE_NAME[st]}</button>
        ))}
      </div>
      {eintraege.length ? (
        <ol className="grid gap-1 text-sm">
          {eintraege.map((e, i) => (
            <li key={i} className={cn("grid grid-cols-[2rem_1fr_auto] gap-2 px-2 py-1", e.ich && "bg-primary/10 font-semibold")}>
              <span className="tabular-nums text-muted">{i + 1}.</span><span className="truncate">{e.name}</span><span className="text-right tabular-nums">{e.punkte}</span>
            </li>
          ))}
        </ol>
      ) : <p className="text-sm text-muted">Noch niemand eingetragen. Der erste Platz ist frei.</p>}
    </section>
  );
}

const TASTEN: Record<string, Taste> = { ArrowLeft: "links", ArrowRight: "rechts", ArrowUp: "hoch", ArrowDown: "runter", a: "links", d: "rechts", w: "hoch", s: "runter", " ": "aktion", Enter: "aktion" };
const SYMBOL: Record<Taste, string> = { links: "←", rechts: "→", hoch: "↑", runter: "↓", aktion: "●" };

/** Ein Automat: Leinwand, fester Takt (60 pro Sekunde), Tastatur, Knöpfe und Finger.
 *  eintragen = false: keine Bestenliste (z. B. auf der Fehlerseite); ziel/onZiel: einmal melden, wenn ein Ziel erreicht ist. */
export function AutomatSpiel({ def, onEingetragen, eintragen = true, ziel, onZiel }: {
  def: SpielDef; onEingetragen?: () => void; eintragen?: boolean; ziel?: (s: Automat) => boolean; onZiel?: () => void;
}) {
  const zielRef = useRef({ ziel, onZiel, erreicht: false });
  useEffect(() => { zielRef.current = { ...zielRef.current, ziel, onZiel }; });
  const leinwand = useRef<HTMLCanvasElement>(null);
  const spiel = useRef<Automat | null>(null);
  const eingabe = useRef<Eingabe>(ruhe());
  const [phase, setPhase] = useState<"bereit" | "laeuft" | "pause" | "vorbei">("bereit");
  const phaseRef = useRef(phase);
  useEffect(() => { phaseRef.current = phase; });
  const [anzeige, setAnzeige] = useState({ punkte: 0, status: "" });
  const [ergebnis, setErgebnis] = useState<string | null>(null);
  const [rekord, setRekord] = useState(0);
  const [masse, setMasse] = useState<[number, number] | null>(null);
  const [stufe, setStufe] = useStufe();
  const rekordSchluessel = `spielhalle-${def.id}-${stufe}`;

  useEffect(() => { const t = setTimeout(() => { try { setRekord(Number(localStorage.getItem(rekordSchluessel) ?? 0)); } catch { /* egal */ } }, 0); return () => clearTimeout(t); }, [rekordSchluessel]);

  // Effekte (Funken, Wackeln, Blitz) nur, wenn Bewegung erlaubt ist
  const bewegt = useBewegung();
  const bewegtRef = useRef(bewegt);
  useEffect(() => { bewegtRef.current = bewegt; });
  const nachlauf = useRef(0);
  const zeichnen = useCallback(() => {
    const c = leinwand.current, s = spiel.current;
    if (!c || !s) return;
    const g = c.getContext("2d");
    if (!g) return;
    const kx = c.width / s.breite, ky = c.height / s.hoehe, eff = bewegtRef.current ? s.effekte : undefined;
    const [vx, vy] = eff ? eff.versatz() : [0, 0];
    if (vx || vy) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height); }
    g.setTransform(kx, 0, 0, ky, vx * kx, vy * ky);
    s.zeichnen(g);
    eff?.zeichnen(g, s.breite, s.hoehe);
  }, []);

  const neu = useCallback(() => {
    cancelAnimationFrame(nachlauf.current);
    const s = def.neu(stufe);
    spiel.current = s;
    const c = leinwand.current;
    if (c) { const k = Math.min(3, Math.max(2, devicePixelRatio || 1)); c.width = s.breite * k; c.height = s.hoehe * k; }
    eingabe.current = ruhe();
    zielRef.current.erreicht = false;
    setMasse([s.breite, s.hoehe]);
    setErgebnis(null);
    zeichnen();
  }, [def, zeichnen, stufe]);
  useEffect(() => { const t = setTimeout(neu, 0); return () => clearTimeout(t); }, [neu]);

  const abschliessen = useCallback(async (punkte: number) => {
    try { if (punkte > Number(localStorage.getItem(rekordSchluessel) ?? 0)) { localStorage.setItem(rekordSchluessel, String(punkte)); setRekord(punkte); } } catch { /* egal */ }
    if (!eintragen) { setErgebnis(null); return; }
    if (punkte <= 0) { setErgebnis("Keine Punkte, keine Bestenliste. Gleich noch mal?"); return; }
    const { data } = await db.rpc("spielhalle_punkte", { spiel: def.id, stufe, punkte });
    const r = data as { ok: boolean; platz?: number; fehler?: string } | null;
    let extra = "";
    if (r?.ok) {
      const b = (await db.rpc("glueck_bonus", { art: "spielhalle" })).data as { ok: boolean; gutschrift?: number } | null;
      if (b?.ok && b.gutschrift) extra = ` +${b.gutschrift} Kronkorken für die Glückskiste.`;
    }
    setErgebnis(r?.ok ? `In der Bestenliste: Platz ${r.platz}.${extra}` : r?.fehler ?? "Eintragen hat nicht geklappt.");
    onEingetragen?.();
  }, [def.id, onEingetragen, eintragen, stufe, rekordSchluessel]);

  // Spielschleife
  useEffect(() => {
    if (phase !== "laeuft") return;
    let letzte = performance.now(), rest = 0, aus = false, anzeigeZeit = 0;
    const takt = (jetzt: number) => {
      if (aus) return;
      const s = spiel.current;
      if (!s) return;
      rest += Math.min(0.25, (jetzt - letzte) / 1000); letzte = jetzt;
      while (rest >= 1 / 60) {
        rest -= 1 / 60;
        s.schritt(1 / 60, eingabe.current);
        s.effekte?.schritt(1 / 60);
        eingabe.current = { ...eingabe.current, neu: {} };
        if (s.vorbei) break;
      }
      zeichnen();
      const zr = zielRef.current;
      if (!zr.erreicht && zr.ziel?.(s)) { zr.erreicht = true; zr.onZiel?.(); }
      if (jetzt - anzeigeZeit > 200) { anzeigeZeit = jetzt; setAnzeige({ punkte: s.punkte, status: s.status() }); }
      if (s.vorbei) {
        setAnzeige({ punkte: s.punkte, status: s.status() }); setPhase("vorbei"); void abschliessen(s.punkte);
        // Funken und Explosionen noch kurz auslaufen lassen
        let vorher = jetzt;
        const bis = jetzt + 1600;
        const nach = (t: number) => { s.effekte?.schritt(Math.min(0.05, (t - vorher) / 1000)); vorher = t; zeichnen(); if (t < bis && spiel.current === s) nachlauf.current = requestAnimationFrame(nach); };
        nachlauf.current = requestAnimationFrame(nach);
        return;
      }
      requestAnimationFrame(takt);
    };
    requestAnimationFrame(takt);
    const weg = () => { if (document.hidden) setPhase("pause"); };
    document.addEventListener("visibilitychange", weg);
    return () => { aus = true; document.removeEventListener("visibilitychange", weg); };
  }, [phase, zeichnen, abschliessen]);

  const druecken = (t: Taste, an: boolean) => {
    const e = eingabe.current;
    eingabe.current = { ...e, [t]: an, neu: an ? { ...e.neu, [t]: true } : e.neu };
  };
  const starten = () => { if (phase === "vorbei") neu(); setPhase("laeuft"); leinwand.current?.focus({ preventScroll: true }); leinwand.current?.scrollIntoView({ block: "center", behavior: "smooth" }); };

  // Tastatur, solange das Spiel läuft (Pfeile scrollen dann nicht die Seite)
  useEffect(() => {
    const runter = (ev: KeyboardEvent) => {
      if ((ev.target as HTMLElement)?.closest?.("input, textarea, select")) return;
      if ((ev.key === "p" || ev.key === "Escape") && phaseRef.current === "laeuft") { setPhase("pause"); return; }
      const t = TASTEN[ev.key];
      if (!t) return;
      if (phaseRef.current !== "laeuft") { if (t === "aktion" && ev.key !== " ") return; if (t === "aktion") { ev.preventDefault(); starten(); } return; }
      ev.preventDefault();
      if (!ev.repeat) druecken(t, true);
    };
    const hoch = (ev: KeyboardEvent) => { const t = TASTEN[ev.key]; if (t) druecken(t, false); };
    window.addEventListener("keydown", runter); window.addEventListener("keyup", hoch);
    return () => { window.removeEventListener("keydown", runter); window.removeEventListener("keyup", hoch); };
  });

  const zeigerAus = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    const s = spiel.current, r = ev.currentTarget.getBoundingClientRect();
    if (!s) return null;
    return { x: ((ev.clientX - r.left) / r.width) * s.breite, y: ((ev.clientY - r.top) / r.height) * s.hoehe };
  };

  return (
    <div className="grid gap-3">
      <div className="kante relative overflow-hidden bg-black">
        <canvas ref={leinwand} tabIndex={0} aria-label={`${def.name}, Spielfläche`} className="mx-auto block touch-none outline-none" style={{ aspectRatio: masse ? `${masse[0]} / ${masse[1]}` : undefined, width: masse ? `min(100%, calc((100svh - 150px) * ${masse[0] / masse[1]}))` : "100%" }}
          onPointerDown={(ev) => {
            if (phase !== "laeuft") return;
            try { ev.currentTarget.setPointerCapture(ev.pointerId); } catch { /* egal */ }
            if (def.zeiger) eingabe.current = { ...eingabe.current, zeiger: zeigerAus(ev) };
            if (def.tippen) druecken("aktion", true);
          }}
          onPointerMove={(ev) => { if (def.zeiger && eingabe.current.zeiger) eingabe.current = { ...eingabe.current, zeiger: zeigerAus(ev) }; }}
          onPointerUp={() => { eingabe.current = { ...eingabe.current, zeiger: null }; if (def.tippen) druecken("aktion", false); }}
          onPointerCancel={() => { eingabe.current = { ...eingabe.current, zeiger: null }; }} />
        {phase !== "laeuft" && (
          <div className="absolute inset-0 grid place-items-center bg-black/75 p-4 text-center text-white">
            <div className="grid max-w-sm justify-items-center gap-3">
              <p className="breit text-3xl">{phase === "vorbei" ? "Vorbei" : phase === "pause" ? "Pause" : eintragen ? spielName(def.id, def.name) : def.name}</p>
              {phase === "vorbei" && <p className="text-xl font-semibold tabular-nums">{anzeige.punkte} Punkte</p>}
              {phase === "vorbei" && ergebnis && <p className="text-sm">{ergebnis}</p>}
              {phase === "bereit" && <p className="text-sm text-white/85">{def.steuerung}</p>}
              {phase !== "pause" && (
                <div role="radiogroup" aria-label="Stufe" className="flex gap-1">
                  {STUFEN.map((st) => (
                    <button key={st} type="button" role="radio" aria-checked={stufe === st} onClick={() => setStufe(st)}
                      className={cn("kante kante-s px-3 py-1.5 text-sm font-semibold", stufe === st ? "bg-white text-black" : "bg-white/15 hover:bg-white/25")}>{STUFE_NAME[st]}</button>
                  ))}
                </div>
              )}
              <Button className="h-12 min-w-40 text-lg" onClick={starten}>{phase === "vorbei" ? "Noch mal" : phase === "pause" ? "Weiter" : "Starten"}</Button>
              {phase !== "vorbei" && <p className="text-xs text-white/70">Leertaste startet, P oder Esc pausiert.</p>}
            </div>
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="font-semibold tabular-nums">{anzeige.punkte} Punkte <span className="font-normal text-muted">{anzeige.status}</span></span>
        <span className="text-muted tabular-nums">Dein Rekord ({STUFE_NAME[stufe]}) auf diesem Gerät: {rekord}</span>
        {phase === "laeuft" && <button type="button" onClick={() => setPhase("pause")} className="font-semibold underline underline-offset-4">Pause</button>}
      </div>
      {/* Knöpfe fürs Handy */}
      <div className="flex flex-wrap justify-center gap-2 select-none md:hidden" aria-label="Steuerung">
        {def.tasten.map((t) => (
          <button key={t} type="button" aria-label={def.tastenNamen?.[t] ?? t}
            onPointerDown={(ev) => { ev.preventDefault(); if (phase !== "laeuft") return; try { ev.currentTarget.setPointerCapture(ev.pointerId); } catch { /* egal */ } druecken(t, true); }}
            onPointerUp={() => druecken(t, false)} onPointerCancel={() => druecken(t, false)} onContextMenu={(ev) => ev.preventDefault()}
            className={cn("kante kante-s grid h-16 min-w-16 touch-none place-items-center px-3 text-2xl font-black text-white", t === "aktion" ? "brand min-w-24 text-base" : "bg-black")}>
            {t === "aktion" ? (def.tastenNamen?.aktion ?? "Aktion") : def.tastenNamen?.[t] ? <span className="text-sm">{SYMBOL[t]} {def.tastenNamen[t]}</span> : SYMBOL[t]}
          </button>
        ))}
      </div>
    </div>
  );
}
