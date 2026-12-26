"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Ruhig } from "@/lib/bewegung";
import { WinterBild } from "@/components/winter-bild";
import { mitspieler, neuerRaum, useParty, type Anwesend } from "@/lib/party-kanal";
import { cn } from "@/lib/utils";

/** Was jeder Spielstand mitbringt: wer leitet, Zähler und Uhrzeit der Leitung (für Countdowns auf allen Geräten). */
export type Basis = { host: string; seq: number; jetzt: number };
type PN<S, A, X> = { typ: "stand"; s: S } | { typ: "hallo" } | { typ: "a"; a: A; name: string } | { typ: "x"; x: X };

/**
 * Gemeinsamer Raum: Wer ihn eröffnet, leitet (hält den Stand, wertet Aktionen aus, schickt den Stand an alle).
 * Alle anderen schicken nur Aktionen. Ist die Leitung weg, kann jemand anderes übernehmen.
 */
export function useSpielraum<S extends Basis, A, X = never>(opt: {
  spiel: string; raum: string | null; rolle: Anwesend["rolle"];
  aktion: (s: S, a: A, von: string, name: string, jetzt: number) => S | null;
  takt?: (s: S, jetzt: number, da: Anwesend[]) => S | null;
  extra?: (x: X, von: string) => void;
  hallo?: () => void;
}) {
  const { spiel, raum, rolle } = opt;
  const [stand, setStand] = useState<S | null>(null);
  const standRef = useRef<S | null>(null);
  const versatz = useRef(0);
  const optRef = useRef(opt);
  useEffect(() => { optRef.current = opt; });
  const speicher = raum ? `party-${spiel}-${raum}` : null;
  const uidRef = useRef<string | null>(null);
  const senden = useRef<(n: PN<S, A, X>) => void>(() => {});
  const daRef = useRef<Anwesend[]>([]);
  const setzenRef = useRef<(s: S) => void>(() => {});
  // Ein Beamer-Tab leitet nie, auch wenn er zum selben Konto gehört wie die Leitung (sonst rechnen zwei Tabs jede Aktion doppelt)
  const rolleRef = useRef(rolle);
  useEffect(() => { rolleRef.current = rolle; });
  const leite = (s: S | null) => !!s && s.host === uidRef.current && rolleRef.current !== "beamer";

  const party = useParty<PN<S, A, X>>(spiel, raum, rolle, (n, von) => {
    const o = optRef.current, alt = standRef.current;
    if (n.typ === "stand") {
      if (!alt || n.s.seq >= alt.seq) { standRef.current = n.s; versatz.current = n.s.jetzt - Date.now(); setStand(n.s); }
    } else if (n.typ === "hallo") {
      if (alt && leite(alt)) senden.current?.({ typ: "stand", s: { ...alt, jetzt: Date.now() } });
      o.hallo?.();
    } else if (n.typ === "a") {
      if (alt && leite(alt)) { const neu = o.aktion(alt, n.a, von, n.name, Date.now()); if (neu) setzenRef.current(neu); }
    } else o.extra?.(n.x, von);
  });
  const { uid, name, anwesend, verbunden, schicken } = party;
  useEffect(() => { uidRef.current = uid; senden.current = schicken; daRef.current = anwesend; });

  const setzen = useCallback((s: S) => {
    const neu = { ...s, seq: s.seq + 1, jetzt: Date.now() };
    standRef.current = neu; versatz.current = 0; setStand(neu);
    if (speicher) try { localStorage.setItem(speicher, JSON.stringify(neu)); } catch { /* egal */ }
    senden.current({ typ: "stand", s: neu });
  }, [speicher]);
  useEffect(() => { setzenRef.current = setzen; });

  // Beim Betreten: eigenen gespeicherten Stand als Leitung fortsetzen, sonst nach dem Stand fragen
  useEffect(() => {
    standRef.current = null;
    const t0 = setTimeout(() => { if (!standRef.current) setStand(null); }, 0);
    if (!speicher || !uid) return () => clearTimeout(t0);
    let alt: S | null = null;
    try { alt = JSON.parse(localStorage.getItem(speicher) ?? "null") as S | null; } catch { /* egal */ }
    const t1 = setTimeout(() => { if (!standRef.current && alt && alt.host === uid && Date.now() - alt.jetzt < 12 * 3600e3 && rolle === "spieler") setzenRef.current(alt); }, 0);
    return () => { clearTimeout(t0); clearTimeout(t1); };
  }, [speicher, uid, rolle]);
  useEffect(() => {
    if (!raum) return;
    const frage = () => { if (!standRef.current) senden.current({ typ: "hallo" }); };
    const t = setTimeout(frage, 300), i = setInterval(frage, 3000);
    return () => { clearTimeout(t); clearInterval(i); };
  }, [raum, verbunden]);

  const host = !!stand && !!uid && stand.host === uid && rolle !== "beamer";
  // Leitung: regelmäßig Stand schicken und den Takt des Spiels laufen lassen
  useEffect(() => {
    if (!host) return;
    const i = setInterval(() => { const s = standRef.current; if (s) senden.current({ typ: "stand", s: { ...s, jetzt: Date.now() } }); }, 4000);
    const t = setInterval(() => { const s = standRef.current, f = optRef.current.takt; if (s && f) { const n = f(s, Date.now(), daRef.current); if (n) setzenRef.current(n); } }, 500);
    return () => { clearInterval(i); clearInterval(t); };
  }, [host]);

  // Kommt nach 6 Sekunden kein Stand, leitet niemand den Raum
  const [ohneLeitung, setOhneLeitung] = useState(false);
  useEffect(() => {
    const t0 = setTimeout(() => setOhneLeitung(false), 0);
    if (stand || !raum) return () => clearTimeout(t0);
    const t = setTimeout(() => setOhneLeitung(true), 6000);
    return () => { clearTimeout(t0); clearTimeout(t); };
  }, [stand, raum]);

  const [hostWeg, setHostWeg] = useState(false);
  useEffect(() => {
    if (!stand || host) { const t = setTimeout(() => setHostWeg(false), 0); return () => clearTimeout(t); }
    const da = anwesend.some((a) => a.uid === stand.host);
    if (da) { const t = setTimeout(() => setHostWeg(false), 0); return () => clearTimeout(t); }
    const t = setTimeout(() => setHostWeg(true), 8000);
    return () => clearTimeout(t);
  }, [stand, host, anwesend]);

  return {
    stand, host, uid, name, anwesend, verbunden, hostWeg, ohneLeitung, setzen,
    jetzt: () => Date.now() + (host ? 0 : versatz.current),
    schicke: (a: A) => {
      const s = standRef.current;
      if (!s || !uid) return;
      if (s.host === uid && rolle !== "beamer") { const n = optRef.current.aktion(s, a, uid, name ?? "", Date.now()); if (n) setzen(n); }
      else schicken({ typ: "a", a, name: name ?? "" });
    },
    x: (x: X) => schicken({ typ: "x", x }),
    eroeffnen: (s: Omit<S, "host" | "seq" | "jetzt">) => { if (uid) setzen({ ...s, host: uid, seq: 0, jetzt: Date.now() } as S); },
    uebernehmen: () => { const s = standRef.current; if (s && uid) setzen({ ...s, host: uid, seq: s.seq + 1000 }); },
  };
}

/** Raum eröffnen oder mit Code beitreten. */
export function RaumWahl({ spiel, onRaum }: { spiel: string; onRaum: (raum: string, neu: boolean) => void }) {
  const [code, setCode] = useState("");
  const [letzter, setLetzter] = useState<string | null>(null);
  useEffect(() => { const t = setTimeout(() => { try { setLetzter(localStorage.getItem(`party-${spiel}-raum`)); } catch { /* egal */ } }, 0); return () => clearTimeout(t); }, [spiel]);
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="kante bg-card p-6">
        <h2 className="breit text-2xl">Neue Runde</h2>
        <p className="mt-2 text-muted">Du eröffnest einen Raum und bekommst einen Code. Die anderen treten damit bei, der Beamer zeigt das Spiel für alle.</p>
        <Button className="mt-5" onClick={() => onRaum(neuerRaum(), true)}>Raum eröffnen</Button>
      </div>
      <form className="kante bg-card p-6" onSubmit={(e) => { e.preventDefault(); if (/^\d{4}$/.test(code)) onRaum(code, false); }}>
        <h2 className="breit text-2xl">Mitspielen</h2>
        <p className="mt-2 text-muted">Code vom Beamer oder von der Person, die den Raum eröffnet hat.</p>
        <div className="mt-5 flex gap-2">
          <input inputMode="numeric" pattern="\d{4}" maxLength={4} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} placeholder="Code" aria-label="Raumcode"
            className="breit h-11 w-32 border-b-2 border-border bg-foreground/[.04] px-3 text-xl tracking-[.2em] tabular-nums outline-none focus:border-primary" />
          <Button disabled={code.length !== 4}>Beitreten</Button>
        </div>
        {letzter && letzter !== code && <button type="button" className="mt-4 text-sm font-semibold text-primary underline underline-offset-4" onClick={() => onRaum(letzter, false)}>Zurück in Raum {letzter}</button>}
      </form>
    </div>
  );
}

/** Raum aus der Adresse (?raum= oder ?beamer=) lesen und beim Wechsel die Adresse anpassen. */
export function useRaumAusAdresse(spiel: string) {
  const [zustand, setZustand] = useState<{ raum: string | null; beamer: boolean } | null>(null);
  useEffect(() => {
    const t = setTimeout(() => {
      const q = new URLSearchParams(location.search), b = q.get("beamer"), r = b ?? q.get("raum");
      setZustand({ raum: r && /^\d{4}$/.test(r) ? r : null, beamer: b !== null });
    }, 0);
    return () => clearTimeout(t);
  }, []);
  const wechseln = useCallback((raum: string | null, beamer = false) => {
    const u = new URL(location.href);
    u.search = raum ? `?${beamer ? "beamer" : "raum"}=${raum}` : "";
    history.replaceState(null, "", u);
    if (raum && !beamer) try { localStorage.setItem(`party-${spiel}-raum`, raum); } catch { /* egal */ }
    setZustand({ raum, beamer });
  }, [spiel]);
  return { zustand, wechseln };
}

/** Kopfzeile im Raum: Code, wer da ist, Beamer-Link, Leitung übernehmen, verlassen. */
export function RaumLeiste({ raum, anwesend, verbunden, hostWeg, onUebernehmen, onVerlassen }: {
  raum: string; anwesend: Anwesend[]; verbunden: boolean; hostWeg: boolean; onUebernehmen: () => void; onVerlassen: () => void;
}) {
  const leute = mitspieler(anwesend);
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
      <span className="font-semibold">Raum <span className="breit text-lg tabular-nums">{raum}</span></span>
      <span className="text-muted">{verbunden ? `${leute.length} ${leute.length === 1 ? "Person" : "Personen"} da` : "verbindet …"}</span>
      <a href={`?beamer=${raum}`} target="_blank" rel="noreferrer" className="font-semibold text-primary underline underline-offset-4">Beamer öffnen</a>
      {hostWeg && <button type="button" onClick={onUebernehmen} className="font-semibold text-primary underline underline-offset-4">Leitung ist weg: übernehmen</button>}
      <button type="button" onClick={onVerlassen} className="ml-auto font-semibold underline underline-offset-4">Raum verlassen</button>
    </div>
  );
}

/**
 * Dunkle Bühne für Beamer und Spielansicht (gleiche Regeln wie beim Werwolf: keine weißen Flächen, kräftige Schrift).
 * Am Beamer füllt sie den ganzen Bildschirm.
 */
export function PartyBuehne({ beamer = false, winter = false, oben, children, className }: {
  beamer?: boolean; winter?: boolean; oben?: React.ReactNode; children: React.ReactNode; className?: string;
}) {
  const flaeche = useRef<HTMLDivElement>(null);
  return (
    <Ruhig an={beamer}>
    <div ref={flaeche} className={cn("@container relative isolate flex flex-col overflow-hidden bg-black text-white", beamer ? "fixed inset-0 z-[70]" : "kante min-h-[420px] w-full", className)}>
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(120%_80%_at_50%_0%,#3a0004_0%,#000_62%)]" />
      {winter && <div aria-hidden className="pointer-events-none absolute inset-0 -z-10"><WinterBild /></div>}
      <div className="relative flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-[max(16px,3cqw)] pt-[max(12px,2cqw)] text-[max(13px,1.2cqw)] font-semibold">
        <span className="min-w-0">{oben}</span>
        <button type="button" className="underline decoration-2 underline-offset-4" onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void flaeche.current?.requestFullscreen(); }}>Vollbild</button>
      </div>
      <div className="relative flex min-h-0 flex-1 flex-col px-[max(16px,3cqw)] pb-[max(16px,2.5cqw)] pt-[max(10px,1.5cqw)]">{children}</div>
    </div>
    </Ruhig>
  );
}

/** Restzeit in Sekunden, jede Viertelsekunde neu. */
export function useRestzeit(bis: number | null, jetzt: () => number) {
  // Restzeit gehört immer zu einem bestimmten Ende: nach einem Wechsel gibt es null, bis neu gerechnet ist (nie die alte Zahl)
  const [rest, setRest] = useState<{ bis: number; s: number } | null>(null);
  const uhr = useRef(jetzt);
  useEffect(() => { uhr.current = jetzt; });
  useEffect(() => {
    if (!bis) return;
    const f = () => setRest({ bis, s: Math.max(0, Math.ceil((bis - uhr.current()) / 1000)) });
    const t = setTimeout(f, 0), i = setInterval(f, 250);
    return () => { clearTimeout(t); clearInterval(i); };
  }, [bis]);
  return bis && rest?.bis === bis ? rest.s : null;
}
