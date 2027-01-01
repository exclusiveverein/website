"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Konfetti } from "@/components/effekte";
import { useBewegung } from "@/lib/bewegung";
import { spielName, useSpielTitel } from "@/lib/inhalte";
import { db } from "@/lib/supabase";
import { cn } from "@/lib/utils";

type Stufe = "gewoehnlich" | "selten" | "episch" | "legendaer";
type Gewinn = { id: string; name: string; stufe: Stufe; zeichen: string; chance?: number; kronkorken?: number };
type Stand = {
  ok: boolean; fehler?: string; bonus: number; tagesbonus: number; kronkorken: number; preis: number; geoeffnet: number;
  spielhalle: { menge: number; max: number; heute: number };
  gewinne: Gewinn[]; inventar: Record<string, number>;
  ruhm: { name: string; gewinn: string; stufe: Stufe; zeit: string }[];
};

const STUFEN: Stufe[] = ["legendaer", "episch", "selten", "gewoehnlich"];
const STUFE: Record<Stufe, { name: string; farbe: string; rang: number }> = {
  gewoehnlich: { name: "Gewöhnlich", farbe: "#8f8f8f", rang: 0 },
  selten: { name: "Selten", farbe: "#3d8bff", rang: 1 },
  episch: { name: "Episch", farbe: "#e30009", rang: 2 },
  legendaer: { name: "Legendär", farbe: "#ffc400", rang: 3 },
};
const WACKELN = 1200;

/** Kronkorken als kleines Zeichen (gezackter Rand). */
function Kronkorken({ className, hell = false }: { className?: string; hell?: boolean }) {
  const zacken = Array.from({ length: 21 }, (_, i) => {
    const w = (i / 21) * Math.PI * 2, r = i % 2 ? 10 : 11.6;
    return `${12 + Math.cos(w) * r},${12 + Math.sin(w) * r}`;
  }).join(" ");
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className}>
      <polygon points={zacken} fill={hell ? "#fff" : "#d40000"} />
      <circle cx="12" cy="12" r="7" fill="none" stroke={hell ? "#d40000" : "#fff"} strokeOpacity={hell ? 1 : 0.55} strokeWidth="1.2" />
    </svg>
  );
}

/** Die Kiste: Korpus und Deckel getrennt, damit der Deckel wegfliegen kann. */
function Kiste({ zustand, farbe }: { zustand: "zu" | "wackelt" | "offen"; farbe: string | null }) {
  return (
    <svg viewBox="0 0 260 230" className={cn("relative w-[min(70vw,300px)]", zustand === "wackelt" && "gk-wackeln", zustand === "wackelt" && farbe && "gk-glimmen")}
      style={farbe ? ({ "--gk": farbe } as React.CSSProperties) : undefined} aria-hidden>
      {/* Korpus mit abgeschrägten unteren Ecken wie im Logo */}
      <polygon points="28,108 232,108 232,196 210,218 50,218 28,196" fill="#5a0005" />
      <polygon points="28,108 232,108 232,130 28,130" fill="#2a0002" />
      <polygon points="28,150 232,150 232,160 28,160" fill="#7a0006" />
      <polygon points="28,108 44,108 44,218 28,196" fill="#1b1b1b" />
      <polygon points="216,108 232,108 232,196 216,212" fill="#1b1b1b" />
      {/* Schloss mit dem X */}
      <polygon points="114,118 146,118 146,146 138,154 122,154 114,146" fill="#d9d9d9" />
      <path d="M122 126 L138 146 M138 126 L122 146" stroke="#d40000" strokeWidth="4" strokeLinecap="square" />
      <g className={cn(zustand === "offen" && "gk-deckel")}>
        <polygon points="24,108 236,108 236,78 212,54 48,54 24,78" fill="#a3000a" />
        <polygon points="24,96 236,96 236,108 24,108" fill="#2a0002" />
        <polygon points="24,78 48,54 60,54 40,80 40,108 24,108" fill="#1b1b1b" />
        <polygon points="236,78 212,54 200,54 220,80 220,108 236,108" fill="#1b1b1b" />
        <polygon points="118,96 142,96 142,108 118,108" fill="#d9d9d9" />
      </g>
    </svg>
  );
}

function GewinnKarte({ g, klein = false, verzoegerung = 0, bewegt }: { g: Gewinn; klein?: boolean; verzoegerung?: number; bewegt: boolean }) {
  const s = STUFE[g.stufe];
  return (
    <div className={cn("kante grid justify-items-center gap-1 border-2 bg-[#141414] text-center text-white", klein ? "px-2 py-3" : "w-[min(80vw,300px)] px-4 py-5", bewegt && "gk-auftauchen")}
      style={{ borderColor: s.farbe, boxShadow: g.stufe === "gewoehnlich" ? undefined : `0 0 ${klein ? 14 : 34}px ${s.farbe}66`, animationDelay: `${verzoegerung}ms` }}>
      <span className={klein ? "text-3xl" : "text-6xl"} aria-hidden>{g.zeichen}</span>
      <span className={cn("breit leading-tight", klein ? "text-xs" : "text-xl")}>{g.name}</span>
      <span className={cn("font-semibold", klein ? "text-[10px]" : "text-sm")} style={{ color: s.farbe }}>{s.name}</span>
    </div>
  );
}

/** /glueckskiste: Kronkorken sammeln, Kisten öffnen, Sammlung und Ruhmeshalle. Nur zum Spaß. */
export function GlueckskisteSeite() {
  const NAME = spielName("glueckskiste", "Glückskiste");
  useSpielTitel("glueckskiste", "Glückskiste");
  const bewegt = useBewegung();
  const [stand, setStand] = useState<Stand | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [phase, setPhase] = useState<"bereit" | "wackelt" | "offen">("bereit");
  const [gezogen, setGezogen] = useState<Gewinn[]>([]);
  const [bonus, setBonus] = useState(0);

  const laden = useCallback(async () => {
    const { data, error } = await db.rpc("glueck_stand");
    const r = data as Stand | null;
    if (error || !r?.ok) { setFehler(r?.fehler ?? "Die Glückskiste ist gerade nicht erreichbar."); return; }
    setStand(r);
    if (r.bonus > 0) setBonus(r.bonus);
  }, []);
  useEffect(() => { const t = setTimeout(() => void laden(), 0); return () => clearTimeout(t); }, [laden]);

  const bester = gezogen.reduce<Gewinn | null>((b, g) => (!b || STUFE[g.stufe].rang > STUFE[b.stufe].rang ? g : b), null);
  const farbe = bester && bester.stufe !== "gewoehnlich" ? STUFE[bester.stufe].farbe : null;

  const oeffnen = async (anzahl: number) => {
    if (!stand || phase === "wackelt") return;
    setFehler(null); setBonus(0); setGezogen([]); setPhase("wackelt");
    const warten = new Promise((f) => setTimeout(f, bewegt ? WACKELN : 0));
    const { data, error } = await db.rpc("glueck_oeffnen", { anzahl });
    const r = data as { ok: boolean; fehler?: string; gewinne?: Gewinn[]; kronkorken?: number } | null;
    if (error || !r?.ok) { setPhase("bereit"); setFehler(r?.fehler ?? "Öffnen hat nicht geklappt, bitte noch einmal."); if (r?.kronkorken !== undefined) setStand((s) => s && { ...s, kronkorken: r.kronkorken! }); return; }
    setGezogen(r.gewinne ?? []);
    await warten;
    setPhase("offen");
    setStand((s) => {
      if (!s) return s;
      const inv = { ...s.inventar };
      for (const g of r.gewinne ?? []) inv[g.name] = (inv[g.name] ?? 0) + 1;
      return { ...s, kronkorken: r.kronkorken ?? s.kronkorken, inventar: inv, geoeffnet: s.geoeffnet + (r.gewinne?.length ?? 0) };
    });
    if ((r.gewinne ?? []).some((g) => g.stufe === "legendaer" || g.stufe === "episch")) void laden();
  };

  if (fehler && !stand) return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="breit text-4xl">{NAME}</h1>
      <p className="mt-4 text-muted">{fehler}</p>
      <Button className="mt-4" onClick={() => { setFehler(null); void laden(); }}>Nochmal versuchen</Button>
    </div>
  );
  if (!stand) return <p className="py-24 text-center text-muted">Lädt die Kiste …</p>;

  const reicht1 = stand.kronkorken >= stand.preis, reicht10 = stand.kronkorken >= stand.preis * 10;
  const gefunden = stand.gewinne.filter((g) => stand.inventar[g.name]).length;
  const kronkornGewinn = gezogen.reduce((n, g) => n + (g.kronkorken ?? 0), 0);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="breit text-4xl md:text-5xl">{NAME}</h1>
          <p className="mt-2 max-w-xl text-muted">Nur zum Spaß. Eine Kiste kostet {stand.preis} Kronkorken, was drin ist, lost die Datenbank aus. Der Hauptgewinn ist legendär.</p>
        </div>
        <div className="kante flex items-center gap-3 bg-card px-4 py-3" aria-live="polite">
          <Kronkorken className="size-9" />
          <div className="leading-tight"><b className="breit block text-3xl tabular-nums">{stand.kronkorken}</b><span className="text-sm text-muted">Kronkorken</span></div>
        </div>
      </div>
      {bonus > 0 && <p role="status" className="kante kante-s brand mt-4 inline-block px-3 py-2 font-semibold text-white">+{bonus} Kronkorken Tagesbonus</p>}

      {/* Bühne */}
      <section aria-label="Kiste" className="kante relative mt-6 grid min-h-[460px] place-items-center overflow-hidden bg-[#0d0d0d] px-4 py-8 text-white">
        {phase === "offen" && farbe && bewegt && (
          <div aria-hidden className="gk-strahlen pointer-events-none absolute left-1/2 top-1/2 size-[900px] -translate-x-1/2 -translate-y-1/2 opacity-40"
            style={{ background: `repeating-conic-gradient(from 0deg, ${farbe} 0deg 8deg, transparent 8deg 24deg)`, maskImage: "radial-gradient(circle, #000 0, transparent 60%)", WebkitMaskImage: "radial-gradient(circle, #000 0, transparent 60%)" }} />
        )}
        {phase === "offen" && bester?.stufe === "legendaer" && bewegt && <div aria-hidden className="gk-blitz pointer-events-none absolute inset-0" style={{ background: STUFE.legendaer.farbe }} />}
        <Konfetti an={phase === "offen" && bester?.stufe === "legendaer"} menge={220} />

        <div className="relative grid justify-items-center gap-5">
          {phase !== "offen" || gezogen.length === 0 ? (
            <Kiste zustand={phase === "wackelt" ? "wackelt" : "zu"} farbe={phase === "wackelt" ? farbe : null} />
          ) : gezogen.length === 1 ? (
            <div className="grid justify-items-center gap-4">
              {bewegt && <div className="-mb-24 opacity-90"><Kiste zustand="offen" farbe={null} /></div>}
              <GewinnKarte g={gezogen[0]} bewegt={bewegt} />
            </div>
          ) : (
            <div className="grid w-full max-w-3xl grid-cols-2 gap-2 sm:grid-cols-5">
              {[...gezogen].map((g, i) => <GewinnKarte key={i} g={g} klein verzoegerung={i * 90} bewegt={bewegt} />)}
            </div>
          )}
          {phase === "offen" && (
            <p role="status" className="text-center text-lg font-semibold">
              {gezogen.length === 1 ? (bester?.stufe === "legendaer" ? "Der Hauptgewinn!" : `Du hast: ${gezogen[0].name}`) : `Bestes Stück: ${bester?.name}`}
              {kronkornGewinn > 0 && <span className="block text-sm font-normal text-white/80">+{kronkornGewinn} Kronkorken zurück in den Beutel</span>}
            </p>
          )}
          <div className="flex flex-wrap justify-center gap-2">
            <Button className="h-12 px-5" disabled={!reicht1 || phase === "wackelt"} onClick={() => void oeffnen(1)}>
              {phase === "offen" ? "Noch eine" : "Kiste öffnen"} · {stand.preis} <Kronkorken hell className="ml-1 size-4" />
            </Button>
            <Button variant="outline" className="h-12 border-white/40 bg-transparent px-5 text-white hover:bg-white/10" disabled={!reicht10 || phase === "wackelt"} onClick={() => void oeffnen(10)}>
              10 Kisten · {stand.preis * 10} <Kronkorken className="ml-1 size-4" />
            </Button>
          </div>
          {fehler && <p role="alert" className="text-sm font-semibold text-[#ff6b6b]">{fehler}</p>}
          {!reicht1 && phase !== "wackelt" && (
            <p className="max-w-sm text-center text-sm text-white/80">
              Keine Kronkorken mehr. Morgen gibt es beim ersten Besuch {stand.tagesbonus} neue, und jede Runde in der <Link href="/spielhalle" className="font-semibold underline underline-offset-4">Spielhalle</Link> bringt {stand.spielhalle.menge} (heute noch {Math.max(0, stand.spielhalle.max - stand.spielhalle.heute)}-mal).
            </p>
          )}
        </div>
      </section>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <section className="kante bg-card p-5">
          <h2 className="breit text-xl">Was drin sein kann</h2>
          <p className="mt-1 text-sm text-muted">Täglich {stand.tagesbonus} Kronkorken beim ersten Besuch, {stand.spielhalle.menge} je Spielhalle-Runde (bis {stand.spielhalle.menge * stand.spielhalle.max} am Tag).</p>
          {STUFEN.map((st) => {
            const liste = stand.gewinne.filter((g) => g.stufe === st);
            if (!liste.length) return null;
            return (
              <div key={st} className="mt-4">
                <p className="text-sm font-semibold" style={{ color: STUFE[st].farbe }}>{STUFE[st].name} · zusammen {Math.round(liste.reduce((n, g) => n + (g.chance ?? 0), 0) * 100) / 100} %</p>
                <ul className="mt-1 grid gap-1 text-sm">
                  {liste.map((g) => (
                    <li key={g.id} className="flex justify-between gap-3 border-b border-border py-1">
                      <span><span aria-hidden className="mr-2">{g.zeichen}</span>{g.name}</span>
                      <span className="tabular-nums text-muted">{g.chance?.toLocaleString("de-DE")} %</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </section>
        <div className="grid content-start gap-6">
          <section className="kante bg-card p-5">
            <h2 className="breit text-xl">Deine Sammlung</h2>
            <p className="mt-1 text-sm text-muted">{gefunden} von {stand.gewinne.length} gefunden · {stand.geoeffnet} Kisten geöffnet</p>
            <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
              {[...stand.gewinne].sort((a, b) => STUFE[b.stufe].rang - STUFE[a.stufe].rang).map((g) => {
                const n = stand.inventar[g.name] ?? 0;
                return (
                  <li key={g.id} title={g.name} className={cn("kante kante-s grid justify-items-center gap-0.5 border px-1 py-2 text-center", n ? "" : "opacity-35 grayscale")} style={{ borderColor: n ? STUFE[g.stufe].farbe : undefined }}>
                    <span className="text-2xl" aria-hidden>{n ? g.zeichen : "?"}</span>
                    <span className="line-clamp-2 text-[11px] leading-tight">{n ? g.name : "noch nicht gefunden"}</span>
                    {n > 0 && <span className="text-[11px] font-semibold tabular-nums">× {n}</span>}
                  </li>
                );
              })}
            </ul>
          </section>
          <section className="kante bg-card p-5">
            <h2 className="breit text-xl">Ruhmeshalle</h2>
            {stand.ruhm.length === 0 ? <p className="mt-1 text-sm text-muted">Noch hat niemand etwas Episches oder Legendäres gezogen.</p> : (
              <ul className="mt-2 grid gap-1 text-sm">
                {stand.ruhm.map((r, i) => (
                  <li key={i} className="flex justify-between gap-3 border-b border-border py-1">
                    <span><b>{r.name}</b> zog <span className="font-semibold" style={{ color: STUFE[r.stufe].farbe }}>{r.gewinn}</span></span>
                    <span className="tabular-nums text-muted">{new Date(r.zeit).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit" })}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
