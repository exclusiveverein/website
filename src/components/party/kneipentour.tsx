"use client";
import { useEffect, useRef, useState } from "react";
import { Bestaetigen } from "@/components/ui/bestaetigen";
import { Button } from "@/components/ui/button";
import { FliegendeZahlen, Konfetti, ZaehlZahl } from "@/components/effekte";
import { StufeWahl } from "@/components/stufe-wahl";
import { useBewegung } from "@/lib/bewegung";
import { spielName, useSpielTitel } from "@/lib/inhalte";
import {
  anfang, BRETT, DINGE, FASS_PREIS, kAktion, kTakt, MAX_DINGE, rangliste, type Ding, type KAktion, type KStand, type Feldart,
} from "@/lib/kneipentour";
import { miniDef } from "@/lib/kneipentour-spiele";
import { mitspieler, rundUmSilvester } from "@/lib/party-kanal";
import { cn } from "@/lib/utils";
import { Minispiel } from "./kneipentour-spiele";
import { PartyBuehne, RaumLeiste, RaumWahl, useRaumAusAdresse, useSpielraum } from "./spielraum";

const NAME = () => spielName("kneipentour", "Kneipentour");
const G = "Gulden";
const FARBEN = ["#e30009", "#ffffff", "#ffd23f", "#4da3ff", "#3ddc84", "#ff8ad8", "#ff9f43", "#b18cff"] as const;
const FELD: Record<Feldart, { klasse: string; text: string; name: string }> = {
  start: { klasse: "bg-white text-black", text: "Start", name: "Start" },
  blau: { klasse: "bg-[#1f5fc4] text-white", text: "+3", name: "Blaues Feld: 3 Gulden" },
  rot: { klasse: "bg-[#c8000a] text-white", text: "−3", name: "Rotes Feld: 3 Gulden weg" },
  glueck: { klasse: "bg-[#1f9d4c] text-white", text: "?", name: "Ereignis: eine Karte" },
  kneipe: { klasse: "bg-[#ffb000] text-black", text: "Kneipe", name: "Kneipe: Dinge kaufen" },
};
const neuerStand = () => ({ ...anfang(), thema: rundUmSilvester() ? "silvester" as const : "klassisch" as const });

/* Dorfstraße statt Oval: geschlossene, geschwungene Strecke mit Einbuchtungen (Fläche 100 × 64), Start unten in der Mitte,
   im Uhrzeigersinn. Die Felder liegen in gleichen Abständen auf der Kurve. */
const BAHN: [number, number][] = [
  [50, 57], [38, 58], [28, 53], [18, 58], [8, 52], [6, 40], [15, 32], [6, 22], [10, 10], [23, 6], [34, 15], [46, 8],
  [58, 6], [67, 15], [78, 6], [91, 9], [94, 22], [85, 31], [94, 41], [92, 53], [80, 58], [70, 52], [60, 58],
];
/** Geschlossene Catmull-Rom-Kurve durch die Bahnpunkte. */
const KURVE: [number, number][] = BAHN.flatMap((p1, i) => {
  const n = BAHN.length, p0 = BAHN[(i - 1 + n) % n], p2 = BAHN[(i + 1) % n], p3 = BAHN[(i + 2) % n];
  return Array.from({ length: 24 }, (_, s): [number, number] => {
    const t = s / 24, f = (k: 0 | 1) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t ** 3);
    return [f(0), f(1)];
  });
});
const STRASSE = `M${KURVE.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join("L")}Z`;
/** Felder in gleichen Abständen auf der Kurve, als Prozent von Breite und Höhe. */
const LAGE: [number, number][] = (() => {
  const laengen = [0];
  for (let i = 1; i <= KURVE.length; i++) laengen.push(laengen[i - 1] + Math.hypot(KURVE[i % KURVE.length][0] - KURVE[i - 1][0], KURVE[i % KURVE.length][1] - KURVE[i - 1][1]));
  const gesamt = laengen[KURVE.length];
  return BRETT.map((_, i) => {
    const ziel = (i / BRETT.length) * gesamt;
    let j = 0; while (laengen[j + 1] < ziel) j++;
    const a = KURVE[j], b = KURVE[(j + 1) % KURVE.length], t = (ziel - laengen[j]) / (laengen[j + 1] - laengen[j] || 1);
    return [a[0] + (b[0] - a[0]) * t, ((a[1] + (b[1] - a[1]) * t) / 64) * 100];
  });
})();
/** Kulisse in den Einbuchtungen der Straße (nur Schmuck). */
const BAEUME: [number, number, number][] = [
  [17, 16, 1.6], [21, 21, 2], [16, 24, 1.4], [80, 16, 1.8], [85, 20, 1.5], [79, 24, 1.3], [17, 46, 1.7], [23, 44, 1.4],
  [83, 46, 1.8], [79, 43, 1.3], [5, 3, 1.4], [33, 3, 1.3], [38, 3, 1.1], [69, 3, 1.3], [4, 60, 1.2], [71, 60, 1.2],
];
const HAEUSER: [number, number][] = [[23, 40], [77, 39], [26, 18], [41, 50]];
/** Kneipen neben den Kneipen-Feldern. */
const KNEIPEN: [number, number][] = [[21, 34], [54, 16], [66, 46]];

/** /kneipentour: Raum wählen, mitspielen oder (?beamer=<raum>) das Brett für alle zeigen. */
export function KneipentourSeite() {
  const { zustand, wechseln } = useRaumAusAdresse("kneipentour");
  useSpielTitel("kneipentour", "Kneipentour");
  const [neu, setNeu] = useState(false);
  if (!zustand) return <p className="mx-auto max-w-6xl px-4 py-12 text-muted">Lädt …</p>;
  if (zustand.beamer && zustand.raum) return <KSpiel raum={zustand.raum} beamer neu={false} onVerlassen={() => wechseln(null)} />;
  return (
    <div className={cn("mx-auto px-4 py-10 md:px-8", zustand.raum ? "max-w-7xl" : "max-w-6xl")}>
      <h1 className="breit text-[clamp(36px,6vw,64px)] leading-none">{NAME()}</h1>
      <p className="mt-3 mb-8 max-w-prose text-muted">Würfeln, Gulden sammeln, goldene Fässer kaufen. Nach jeder Runde spielen alle gleichzeitig ein Minispiel am Handy. Wer am Ende die meisten Fässer hat, gewinnt.</p>
      {zustand.raum
        ? <KSpiel raum={zustand.raum} beamer={false} neu={neu} onVerlassen={() => { setNeu(false); wechseln(null); }} />
        : <RaumWahl spiel="kneipentour" onRaum={(r, n) => { setNeu(n); wechseln(r); }} />}
    </div>
  );
}

function KSpiel({ raum, beamer, neu, onVerlassen }: { raum: string; beamer: boolean; neu: boolean; onVerlassen: () => void }) {
  const daRef = useRef<string[]>([]);
  const r = useSpielraum<KStand, KAktion>({
    spiel: "kneipentour", raum, rolle: beamer ? "beamer" : "spieler",
    aktion: (s, a, von, _n, jetzt) => kAktion(s, a, von, jetzt, daRef.current),
    takt: (s, jetzt, da) => kTakt(s, jetzt, da),
  });
  const { stand, uid, host, schicke } = r;
  useEffect(() => { daRef.current = mitspieler(r.anwesend).map((p) => p.uid); });
  const eroeffnet = useRef(false);
  useEffect(() => {
    if (!neu || eroeffnet.current || !uid || stand) return;
    eroeffnet.current = true;
    r.eroeffnen(neuerStand());
  });

  const oben = beamer
    ? <>Mitspielen: {NAME()} → Raum <span className="breit text-[1.35em] tabular-nums">{raum}</span></>
    : <>Raum {raum}{stand && stand.phase !== "warten" && <> · Runde {Math.min(stand.runde, stand.runden)} von {stand.runden}</>}</>;

  const buehne = (
    <PartyBuehne beamer={beamer} winter={stand?.thema === "silvester" && stand.phase === "warten"} oben={oben}>
      {!stand ? (
        <div className="m-auto text-center">
          <p className="breit text-[clamp(28px,6cqw,110px)]">{NAME()}</p>
          <p className="mt-3 text-[max(15px,1.8cqw)] font-semibold">{r.ohneLeitung ? "In diesem Raum ist gerade niemand, der ihn leitet." : r.verbunden ? "Warte auf die Leitung des Raums …" : "Verbinde …"}</p>
          {r.ohneLeitung && !beamer && <Button className="mt-5" onClick={() => r.eroeffnen(neuerStand())}>Raum selbst leiten</Button>}
        </div>
      ) : stand.phase === "warten" ? (
        <Warteraum stand={stand} raum={raum} beamer={beamer} />
      ) : (
        <div className={cn("grid min-h-0 flex-1 gap-[max(12px,2cqw)]", beamer ? "grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] items-start" : "@4xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]")}>
          {(beamer || stand.phase !== "minispiel") && <Brett stand={stand} uid={beamer ? null : uid} />}
          {beamer ? <BeamerSeite stand={stand} jetzt={r.jetzt} /> : <Panel stand={stand} uid={uid} host={host} jetzt={r.jetzt} schicke={schicke} />}
        </div>
      )}
    </PartyBuehne>
  );
  if (beamer) return buehne;
  return (
    <div>
      <RaumLeiste raum={raum} anwesend={r.anwesend} verbunden={r.verbunden} hostWeg={r.hostWeg} onUebernehmen={r.uebernehmen} onVerlassen={onVerlassen} />
      {buehne}
      {stand && host && <Leitung stand={stand} schicke={schicke} anzahl={mitspieler(r.anwesend).length} />}
      {stand && !host && stand.phase === "warten" && <p className="mt-4 text-muted">{stand.spieler.find((p) => p.uid === stand.host)?.name ?? "Die Leitung"} startet das Spiel, sobald alle da sind.</p>}
    </div>
  );
}

/* ---------- Brett ---------- */

/** Angezeigte Positionen: Figuren laufen Feld für Feld, weite Sprünge (Taxi, Kompass) gehen direkt. */
function useLaufwege(stand: KStand) {
  const bewegt = useBewegung();
  const gezeigt = useRef<Record<string, number>>({});
  const [, neu] = useState(0);
  const kennung = stand.spieler.map((p) => `${p.uid}:${p.pos}`).join("|");
  useEffect(() => {
    const uhr: number[] = [];
    for (const p of stand.spieler) {
      const von = gezeigt.current[p.uid];
      if (von === undefined || !bewegt) { gezeigt.current[p.uid] = p.pos; continue; }
      if (von === p.pos) continue;
      const n = BRETT.length, vor = (p.pos - von + n) % n;
      const weg = vor <= 20 ? Array.from({ length: vor }, (_, k) => (von + k + 1) % n) : [p.pos];
      const takt = Math.min(170, 1600 / weg.length);
      weg.forEach((f, k) => uhr.push(window.setTimeout(() => { gezeigt.current[p.uid] = f; neu((x) => x + 1); }, takt * (k + 1))));
    }
    uhr.push(window.setTimeout(() => neu((x) => x + 1), 0));
    return () => uhr.forEach(clearTimeout);
  }, [kennung, bewegt]); // eslint-disable-line react-hooks/exhaustive-deps
  return (uid: string, echt: number) => gezeigt.current[uid] ?? echt;
}

function FassBild({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 48" aria-hidden className={className}>
      <path d="M8 4h24c4 8 4 32 0 40H8C4 36 4 12 8 4z" fill="#ffb000" stroke="#7a4a00" strokeWidth="2.5" />
      <path d="M5.5 15h29M5.5 33h29" stroke="#7a4a00" strokeWidth="3" />
      <circle cx="20" cy="24" r="4" fill="#fff6d0" stroke="#7a4a00" strokeWidth="2" />
    </svg>
  );
}

function Wuerfel({ wurf, kennung }: { wurf: number[]; kennung: string }) {
  const bewegt = useBewegung();
  const [rollt, setRollt] = useState<number[] | null>(null);
  const zuletzt = useRef(kennung);
  useEffect(() => {
    if (zuletzt.current === kennung) return;
    zuletzt.current = kennung;
    if (!bewegt) return;
    const t0 = setTimeout(() => setRollt(wurf.map(() => 1 + Math.floor(Math.random() * 10))), 0);
    const i = setInterval(() => setRollt(wurf.map(() => 1 + Math.floor(Math.random() * 10))), 70);
    const t1 = setTimeout(() => { clearInterval(i); setRollt(null); }, 650);
    return () => { clearTimeout(t0); clearTimeout(t1); clearInterval(i); };
  }, [kennung, bewegt, wurf]);
  return (
    <span className="flex gap-[1.5cqw]">
      {(rollt ?? wurf).map((w, k) => (
        <span key={`${kennung}-${k}`} className={cn("kante kante-s grid size-[max(40px,6cqw)] place-items-center bg-white text-[max(20px,3.2cqw)] font-black text-black tabular-nums", bewegt && "ani-wurf")}>{w}</span>
      ))}
    </span>
  );
}

/** Hintergrund des Bretts: Wiese, Teich in der Mitte, Straße mit Mittellinie, Bäume, Häuser, Kneipen und Startbanner. */
function Kulisse({ winter }: { winter: boolean }) {
  return (
    <svg viewBox="0 0 100 64" aria-hidden className="absolute inset-0 h-full w-full">
      <polygon points="2,0 100,0 100,62 98,64 0,64 0,2" fill={winter ? "#0f1a22" : "#0c1a10"} />
      <ellipse cx="50" cy="33" rx="26" ry="13" fill="#0a2440" stroke="#1f5fc4" strokeOpacity=".5" strokeWidth=".4" />
      <path d="M36 30q3-1.5 6 0t6 0M54 37q3-1.5 6 0t6 0M44 41q2.5-1.2 5 0" fill="none" stroke="#4da3ff" strokeOpacity=".35" strokeWidth=".4" strokeLinecap="round" />
      <path d={STRASSE} fill="none" stroke="#000" strokeOpacity=".55" strokeWidth="8.4" strokeLinejoin="round" />
      <path d={STRASSE} fill="none" stroke="#3a3a3a" strokeWidth="7" strokeLinejoin="round" />
      <path d={STRASSE} fill="none" stroke="#fff" strokeOpacity=".22" strokeWidth=".35" strokeDasharray="1.6 1.6" />
      {BAEUME.map(([x, y, r], k) => (
        <g key={k}>
          <rect x={x - 0.25} y={y} width=".5" height={r * 0.9} fill="#4a3220" />
          <circle cx={x} cy={y} r={r} fill={k % 3 ? "#1f5a2a" : "#2a6e34"} />
          {winter && <path d={`M${x - r * 0.9} ${y - r * 0.2}a${r * 0.9} ${r * 0.7} 0 0 1 ${r * 1.8} 0z`} fill="#e9f3ff" />}
        </g>
      ))}
      {HAEUSER.map(([x, y], k) => (
        <g key={k}>
          <rect x={x - 1.8} y={y - 1} width="3.6" height="2.8" fill="#d9d9d9" />
          <path d={`M${x - 2.3} ${y - 0.9}L${x} ${y - 3}L${x + 2.3} ${y - 0.9}z`} fill={winter ? "#e9f3ff" : "#8c1d18"} />
          <rect x={x - 0.5} y={y + 0.5} width="1" height="1.3" fill="#3a3a3a" />
        </g>
      ))}
      {KNEIPEN.map(([x, y], k) => (
        <g key={k}>
          <rect x={x - 2.6} y={y - 1.4} width="5.2" height="3.6" fill="#ffb000" />
          <path d={`M${x - 3.2} ${y - 1.3}L${x} ${y - 4}L${x + 3.2} ${y - 1.3}z`} fill={winter ? "#e9f3ff" : "#7a4a00"} />
          <rect x={x - 1.6} y={y - 0.6} width="1.2" height="1.2" fill="#fff6d0" />
          <rect x={x + 0.4} y={y - 0.6} width="1.2" height="1.2" fill="#fff6d0" />
          <rect x={x - 0.5} y={y + 0.8} width="1" height="1.4" fill="#7a4a00" />
        </g>
      ))}
      <g transform="translate(43.5 48)">
        <rect x="0" y="0" width=".4" height="5" fill="#d9d9d9" />
        {[0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => <rect key={`${r}-${c}`} x={0.4 + c * 0.8} y={r * 0.8} width=".8" height=".8" fill={(r + c) % 2 ? "#000" : "#fff"} />))}
      </g>
    </svg>
  );
}

function Brett({ stand, uid }: { stand: KStand; uid: string | null }) {
  const position = useLaufwege(stand);
  const dran = stand.spieler[stand.dran];
  return (
    <div className="@container relative aspect-[100/64] w-full">
      <Konfetti an={stand.phase === "ende"} />
      <Kulisse winter={stand.thema === "silvester"} />
      {BRETT.map((art, i) => {
        const [x, y] = LAGE[i], hier = stand.spieler.filter((p) => position(p.uid, p.pos) === i), fass = stand.fass === i;
        return (
          <div key={i} title={FELD[art].name} style={{ left: `${x}%`, top: `${y}%` }} className="absolute size-[7.2%] -translate-x-1/2 -translate-y-1/2">
            {/* Fläche mit abgeschrägten Ecken; Fass und Figuren liegen außerhalb, damit sie nicht abgeschnitten werden */}
            <span className={cn("kante kante-s absolute inset-0 grid place-items-center font-black", FELD[art].klasse, art === "kneipe" ? "text-[max(6px,1.1cqw)]" : "text-[max(8px,1.6cqw)]")}>{FELD[art].text}</span>
            {fass && <FassBild key={`f-${i}`} className="ani-pop absolute left-1/2 top-1/2 z-10 w-[95%] -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_0_10px_rgba(255,176,0,.95)]" />}
            {hier.length > 0 && (
              <span className="absolute -bottom-[60%] left-1/2 z-10 flex -translate-x-1/2 gap-[1px]">
                {hier.map((p) => (
                  <span key={p.uid} title={p.name} className={cn("ani-hupf grid size-[max(13px,2.4cqw)] place-items-center rounded-full border-2 border-black text-[max(8px,1.2cqw)] font-black text-black", p.uid === dran?.uid && stand.phase === "zug" && "outline-2 outline-white", p.uid === uid && "ring-2 ring-[#ffd23f]")} style={{ background: FARBEN[p.farbe] }}>
                    {p.name.charAt(0)}
                  </span>
                ))}
              </span>
            )}
          </div>
        );
      })}
      <div className="absolute left-1/2 top-[52%] grid w-[46%] -translate-x-1/2 -translate-y-1/2 justify-items-center gap-[1cqw] text-center">
        <p className="breit text-[max(16px,4.2cqw)] leading-none">{NAME()}</p>
        {stand.phase === "zug" && dran && (
          <>
            <p className="text-[max(12px,2.1cqw)] font-semibold"><span className="inline-block size-[1.8cqw] rounded-full align-middle" style={{ background: FARBEN[dran.farbe] }} /> {dran.uid === uid ? "Du bist dran" : `${dran.name} ist dran`}</p>
            {stand.wurf ? <Wuerfel wurf={stand.wurf} kennung={`${stand.zugSeit}-${stand.wurf.join("")}`} /> : <span className="text-[1.8cqw] opacity-80">noch nicht gewürfelt</span>}
          </>
        )}
        {stand.phase === "minispiel" && stand.mini && <p className="ani-pop text-[2.6cqw] font-semibold">Minispiel: {miniDef(stand.mini.id).name}</p>}
        {stand.phase === "ergebnis" && <p className="text-[2.4cqw] font-semibold">Auswertung des Minispiels</p>}
        {stand.phase === "ende" && <p className="ani-pop text-[2.8cqw] font-semibold">{rangliste(stand)[0]?.name} gewinnt!</p>}
        {stand.karte && stand.phase === "zug" && <p key={`${stand.zugSeit}-${stand.karte}`} className="ani-drehen kante kante-s max-w-[95%] bg-[#1f9d4c] px-[1.6cqw] py-[1cqw] text-[1.8cqw] font-semibold">{stand.karte}</p>}
        <ul className="w-[88%] text-[max(9px,1.4cqw)] leading-snug opacity-90 @max-md:hidden">{stand.log.slice(-2).map((t, k) => <li key={k} className="truncate">{t}</li>)}</ul>
      </div>
    </div>
  );
}

/* ---------- Spielerliste, Beamer, Panel ---------- */

function Spielerliste({ stand, gross }: { stand: KStand; gross: boolean }) {
  const liste = stand.phase === "ende" ? rangliste(stand) : stand.spieler;
  return (
    <ul className={cn("grid gap-1", gross ? "text-[max(14px,1.3cqw)]" : "text-sm")}>
      {liste.map((p, k) => (
        <li key={p.uid} className={cn("kante kante-s relative grid grid-cols-[auto_1fr_auto_auto] items-center gap-x-3 px-2.5 py-1.5", stand.spieler[stand.dran]?.uid === p.uid && stand.phase === "zug" ? "bg-white/20" : "bg-white/[.07]")}>
          <span aria-hidden className="size-3 rounded-full" style={{ background: FARBEN[p.farbe] }} />
          <span className="min-w-0 truncate font-semibold">{stand.phase === "ende" && `${k + 1}. `}{p.name}{p.dinge.length > 0 && <span className="ml-1 font-normal opacity-80">· {p.dinge.map((d) => DINGE[d].name).join(", ")}</span>}</span>
          <span className="relative flex items-center gap-1 tabular-nums"><FassBild className="h-[1.2em]" /><b>{p.faesser}</b><FliegendeZahlen wert={p.faesser} className="text-base" /></span>
          <span className="relative w-16 text-right tabular-nums">{p.gulden} G<FliegendeZahlen wert={p.gulden} className="left-auto right-0 translate-x-0 text-sm" /></span>
        </li>
      ))}
    </ul>
  );
}

function Ergebnisse({ stand, gross }: { stand: KStand; gross: boolean }) {
  if (!stand.wertung || !stand.mini) return null;
  const def = miniDef(stand.mini.id);
  return (
    <div className="grid gap-2">
      <p className={cn("breit", gross ? "text-[clamp(20px,2.6cqw,56px)]" : "text-2xl")}>{def.name}</p>
      <ol className="grid gap-1">
        {stand.wertung.map((w, k) => {
          const p = stand.spieler.find((x) => x.uid === w.uid);
          return (
            <li key={w.uid} className={cn("ani-rein kante kante-s flex items-center gap-3 px-3 py-1.5", w.platz === 1 ? "brand" : "bg-white/10")} style={{ animationDelay: `${k * 120}ms` }}>
              <span className="w-6 tabular-nums">{w.platz}.</span>
              <span className="min-w-0 flex-1 truncate font-semibold">{p?.name}</span>
              <span className="tabular-nums">{Number.isFinite(w.wert) ? def.zeigen(w.wert) : "nicht gespielt"}</span>
              {w.gulden > 0 && <b className="tabular-nums">+{w.gulden} G</b>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

const BONUS_TEXT: Record<string, (n: number) => string> = {
  "Minispiel-König": (n) => `${n} ${n === 1 ? "Minispiel" : "Minispiele"} gewonnen`,
  "Großverdiener": (n) => `${n} Gulden im ganzen Spiel eingenommen`,
  "Pechvogel": (n) => (n === 1 ? "einmal auf Rot" : `${n}-mal auf Rot`),
};

function Ende({ stand }: { stand: KStand }) {
  const name = (u: string) => stand.spieler.find((p) => p.uid === u)?.name ?? "?";
  return (
    <div className="grid gap-3">
      <p className="breit text-3xl">Abrechnung</p>
      {stand.boni.length > 0 && (
        <ul className="grid gap-1 text-sm">
          {stand.boni.map((b, k) => <li key={b.titel} className="ani-rein flex items-center gap-2" style={{ animationDelay: `${k * 300}ms` }}><FassBild className="h-5" /><span><b>{b.titel}:</b> {b.uids.map(name).join(", ")} {b.uids.length > 1 ? "bekommen je ein Fass" : "bekommt ein Fass"} dazu{b.wert ? ` (${BONUS_TEXT[b.titel]?.(b.wert) ?? b.wert})` : ""}</span></li>)}
        </ul>
      )}
      <Spielerliste stand={stand} gross={false} />
    </div>
  );
}

function MiniBeamer({ stand, jetzt }: { stand: KStand; jetzt: () => number }) {
  const [, tick] = useState(0);
  useEffect(() => { const i = setInterval(() => tick((x) => x + 1), 250); return () => clearInterval(i); }, []);
  if (!stand.mini) return null;
  const def = miniDef(stand.mini.id), bis = Math.ceil((stand.mini.start - jetzt()) / 1000);
  return (
    <div className="grid gap-3">
      <p className="breit text-[clamp(24px,3.4cqw,72px)] leading-none">{def.name}</p>
      <p className="text-[max(14px,1.5cqw)]">{def.anleitung}</p>
      {bis > 0 ? <p className="breit text-[clamp(40px,8cqw,170px)] leading-none tabular-nums">{bis}</p> : <p className="text-[max(16px,2cqw)] font-semibold">Alle spielen am Handy …</p>}
      <ul className="flex flex-wrap gap-2">
        {stand.spieler.map((p) => <li key={p.uid} className={cn("kante kante-s px-3 py-1 text-[max(13px,1.3cqw)] font-semibold", stand.ergebnisse[p.uid] ? "bg-[#1f9d4c]" : "bg-white/10")}>{p.name}{stand.ergebnisse[p.uid] ? " ✓" : ""}</li>)}
      </ul>
    </div>
  );
}

function BeamerSeite({ stand, jetzt }: { stand: KStand; jetzt: () => number }) {
  return (
    <div className="grid content-start gap-[1.5cqw]">
      {stand.phase === "minispiel" ? <MiniBeamer stand={stand} jetzt={jetzt} />
        : stand.phase === "ergebnis" ? <Ergebnisse stand={stand} gross />
        : stand.phase === "ende" ? <Ende stand={stand} />
        : <Spielerliste stand={stand} gross />}
      {stand.phase !== "ende" && stand.phase !== "zug" && <Spielerliste stand={stand} gross />}
    </div>
  );
}

function Panel({ stand, uid, host, jetzt, schicke }: { stand: KStand; uid: string | null; host: boolean; jetzt: () => number; schicke: (a: KAktion) => void }) {
  const ich = stand.spieler.find((p) => p.uid === uid);
  // Ergebnis melden; falls die Leitung es nicht bekommen hat (Uhr etwas daneben), noch einmal schicken
  const gemeldet = useRef<{ saat: number; wert: number } | null>(null);
  useEffect(() => {
    if (stand.phase !== "minispiel" || !stand.mini || !uid || stand.ergebnisse[uid]) return;
    const g = gemeldet.current;
    if (!g || g.saat !== stand.mini.saat) return;
    const t = setTimeout(() => schicke({ a: "ergebnis", id: stand.mini!.id, saat: g.saat, wert: g.wert }), 1500);
    return () => clearTimeout(t);
  }, [stand, uid, schicke]);

  if (stand.phase === "ende") return <Ende stand={stand} />;
  if (stand.phase === "ergebnis") return (
    <div className="grid content-start gap-3">
      <Ergebnisse stand={stand} gross={false} />
      {host && <Button onClick={() => schicke({ a: "weiter" })}>Weiter</Button>}
      <Spielerliste stand={stand} gross={false} />
    </div>
  );
  if (stand.phase === "minispiel" && stand.mini) {
    const mini = stand.mini;
    return (
      <div className="grid content-start gap-3">
        {ich ? (stand.ergebnisse[ich.uid]
          ? <div className="kante grid min-h-[200px] place-items-center bg-white/[.06] p-4 text-center"><p className="font-semibold">Dein Ergebnis: {miniDef(mini.id).zeigen(stand.ergebnisse[ich.uid].wert)}. Warte auf die anderen.</p></div>
          : <div className="kante bg-white/[.06]"><Minispiel key={mini.saat} id={mini.id} saat={mini.saat} start={mini.start} jetzt={jetzt} onFertig={(wert) => { gemeldet.current = { saat: mini.saat, wert }; schicke({ a: "ergebnis", id: mini.id, saat: mini.saat, wert }); }} /></div>)
          : <MiniBeamer stand={stand} jetzt={jetzt} />}
        {host && <Bestaetigen titel="Minispiel auswerten" frage="Wer noch nicht fertig ist, bekommt keinen Platz." aktion="Auswerten" onBestaetigt={() => schicke({ a: "weiter" })}
          ausloeser={(auf) => <Button variant="outline" size="sm" onClick={auf}>Jetzt auswerten</Button>} />}
      </div>
    );
  }
  return (
    <div className="grid min-w-0 content-start gap-4">
      {ich ? <Aktionen stand={stand} uid={ich.uid} schicke={schicke} /> : <p className="font-semibold">Du schaust zu.</p>}
      <Spielerliste stand={stand} gross={false} />
      <details className="text-sm">
        <summary className="cursor-pointer font-semibold">Verlauf</summary>
        <ul className="mt-2 grid gap-0.5 text-white/90">{[...stand.log].reverse().map((t, k) => <li key={k}>{t}</li>)}</ul>
      </details>
    </div>
  );
}

function Aktionen({ stand, uid, schicke }: { stand: KStand; uid: string; schicke: (a: KAktion) => void }) {
  const ich = stand.spieler.find((p) => p.uid === uid)!;
  const dran = stand.spieler[stand.dran]?.uid === uid;
  return (
    <div className="kante grid gap-3 bg-white/[.06] p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold"><span aria-hidden className="mr-2 inline-block size-3 rounded-full align-middle" style={{ background: FARBEN[ich.farbe] }} />{ich.name}</p>
        <p className="flex items-center gap-4">
          <span className="relative flex items-center gap-1"><FassBild className="h-7" /><b className="breit text-2xl tabular-nums">{ich.faesser}</b></span>
          <span className="breit relative text-2xl tabular-nums"><ZaehlZahl wert={ich.gulden} /> <span className="text-sm font-semibold">{G}</span><FliegendeZahlen wert={ich.gulden} className="text-xl" /></span>
        </p>
      </div>
      {!dran ? <p className="text-sm text-white/85">{stand.spieler[stand.dran]?.name} ist dran.</p>
        : stand.schritt === "wuerfeln" ? (
          <div className="grid gap-2">
            {ich.dinge.length > 0 && (
              <div className="flex flex-wrap gap-2 text-sm">
                <span className="self-center font-semibold">Einsetzen:</span>
                {[...new Set(ich.dinge)].map((d) => (
                  <button key={d} type="button" aria-pressed={stand.einsatz === d} onClick={() => schicke({ a: "einsetzen", ding: stand.einsatz === d ? null : d })}
                    className={cn("kante kante-s px-3 py-1.5 font-semibold", stand.einsatz === d ? "bg-[#ffb000] text-black" : "bg-white/15")}>{DINGE[d].name}</button>
                ))}
              </div>
            )}
            <Button key={`${stand.runde}-${stand.dran}`} className="ani-leuchten h-14 min-w-40 text-xl" onClick={() => schicke({ a: "wuerfeln" })}>{stand.einsatz === "kompass" ? "Zum Fass ziehen" : stand.einsatz === "wuerfel" ? "Zwei Würfel werfen" : "Würfeln"}</Button>
          </div>
        ) : stand.schritt === "kaufen" ? (
          <div className="ani-pop grid gap-2">
            <p className="flex items-center gap-2"><FassBild className="h-10" /> <span>Das goldene Fass! Für <b>{FASS_PREIS} {G}</b> gehört es dir.</span></p>
            <div className="flex flex-wrap gap-2">
              <Button className="h-12" disabled={ich.gulden < FASS_PREIS} onClick={() => schicke({ a: "kaufen", ja: true })}>Fass kaufen</Button>
              <Button className="h-12" variant="outline" onClick={() => schicke({ a: "kaufen", ja: false })}>{ich.gulden < FASS_PREIS ? "Zu wenig Gulden, weiter" : "Nicht kaufen"}</Button>
            </div>
          </div>
        ) : stand.schritt === "laden" ? (
          <div className="grid gap-2">
            <p className="font-semibold">Kneipe: Was darf’s sein?</p>
            {(Object.keys(DINGE) as Ding[]).map((d) => (
              <Button key={d} variant="outline" className="h-auto justify-start py-2 text-left" disabled={ich.gulden < DINGE[d].preis || ich.dinge.length >= MAX_DINGE} onClick={() => schicke({ a: "laden", ding: d })}>
                <span><b>{DINGE[d].name}</b> für {DINGE[d].preis} {G}<span className="block text-xs font-normal opacity-80">{DINGE[d].text}</span></span>
              </Button>
            ))}
            {ich.dinge.length >= MAX_DINGE && <p className="text-xs">Du trägst schon zwei Dinge.</p>}
            <Button onClick={() => schicke({ a: "laden", ding: null })}>{stand.log.at(-1)?.includes(" kauft: ") ? "Fertig, weiter" : "Nichts, weiter"}</Button>
          </div>
        ) : (
          <Button className="h-12" onClick={() => schicke({ a: "zugEnde" })}>Zug beenden</Button>
        )}
    </div>
  );
}

/* ---------- Warteraum und Leitung ---------- */

function Warteraum({ stand, raum, beamer }: { stand: KStand; raum: string; beamer: boolean }) {
  return (
    <div className="my-auto grid gap-[3cqw] @3xl:grid-cols-[1fr_auto] @3xl:items-end">
      <div>
        <p className="breit text-[clamp(32px,7cqw,150px)] leading-[.92]">{NAME()}</p>
        <p className="mt-[1.5cqw] max-w-[60ch] text-[max(15px,1.9cqw)] font-semibold leading-snug">
          {beamer ? "Handy raus, Spiel öffnen und mit dem Code beitreten." : "Würfeln, Gulden sammeln, Fässer kaufen. Nach jeder Runde ein Minispiel für alle."}
        </p>
        <ul className="mt-[2.5cqw] flex flex-wrap gap-2">
          {stand.spieler.map((p) => <li key={p.uid} className="kante kante-s bg-white/10 px-3 py-1.5 text-[max(14px,1.5cqw)] font-semibold">{p.name}</li>)}
          {stand.bots > 0 && <li className="kante kante-s bg-white/10 px-3 py-1.5 text-[max(14px,1.5cqw)] font-semibold">+ {stand.bots} Bot{stand.bots > 1 ? "s" : ""}</li>}
        </ul>
      </div>
      {beamer && (
        <div className="kante bg-white/10 px-[3cqw] py-[2cqw] text-center">
          <p className="text-[max(14px,1.4cqw)] font-semibold">Raum</p>
          <p className="breit text-[clamp(48px,12cqw,240px)] leading-none tabular-nums">{raum}</p>
        </div>
      )}
    </div>
  );
}

function Leitung({ stand, schicke, anzahl }: { stand: KStand; schicke: (a: KAktion) => void; anzahl: number }) {
  return (
    <div className="kante mt-4 grid gap-5 bg-card p-5 md:grid-cols-2">
      <div className="grid content-start gap-4">
        <h2 className="breit text-xl">Einstellungen</h2>
        {stand.phase === "warten" ? (
          <>
            <label className="grid gap-1 text-sm font-semibold">Runden
              <select value={stand.runden} onChange={(e) => schicke({ a: "einstellen", runden: Number(e.target.value) })} className="h-10 border-b-2 border-border bg-foreground/[.04] px-2">
                {[5, 10, 15, 20].map((n) => <option key={n} value={n}>{n} Runden</option>)}
              </select>
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm font-semibold">Bots</span>
              <Button size="sm" variant="outline" aria-label="Einen Bot weniger" disabled={stand.bots === 0} onClick={() => schicke({ a: "einstellen", bots: stand.bots - 1 })}>−</Button>
              <span className="w-6 text-center font-semibold tabular-nums">{stand.bots}</span>
              <Button size="sm" variant="outline" aria-label="Einen Bot mehr" disabled={stand.bots >= 7} onClick={() => schicke({ a: "einstellen", bots: stand.bots + 1 })}>+</Button>
            </div>
            {stand.bots > 0 && <StufeWahl titel="Stärke der Bots" wert={stand.botStufe} setzen={(botStufe) => schicke({ a: "einstellen", botStufe })}
              text={{ leicht: "Bots sind in Minispielen langsam und lassen das Fass auch mal stehen.", mittel: "Bots spielen ordentlich und kaufen jedes Fass, das sie bezahlen können.", schwer: "Bots sind in Minispielen schnell und nutzen Kompass und zweiten Würfel klug." }[stand.botStufe]} />}
            <div role="radiogroup" aria-label="Aussehen" className="flex gap-2">
              {(["silvester", "klassisch"] as const).map((t) => (
                <button key={t} type="button" role="radio" aria-checked={stand.thema === t} onClick={() => schicke({ a: "einstellen", thema: t })}
                  className={cn("kante kante-s px-3 py-2 text-sm font-semibold", stand.thema === t ? "bg-foreground text-background" : "bg-foreground/[.06]")}>{t === "silvester" ? "Silvester" : "Klassisch"}</button>
              ))}
            </div>
          </>
        ) : <p className="text-sm text-muted">Runde {Math.min(stand.runde, stand.runden)} von {stand.runden}.</p>}
      </div>
      <div className="grid content-start gap-3">
        {stand.phase === "warten" ? (
          <>
            <Button disabled={anzahl + stand.bots < 2} onClick={() => schicke({ a: "start" })}>{anzahl + stand.bots < 2 ? "Mindestens zwei Spieler (Bots zählen mit)" : `Spiel starten mit ${anzahl + stand.bots}`}</Button>
            <p className="text-sm text-muted">Jede Runde würfelt jeder einmal, danach kommt ein Minispiel. Wer am Ende die meisten Fässer hat, gewinnt, bei Gleichstand entscheiden die Gulden.</p>
          </>
        ) : (
          <Bestaetigen titel="Zurück zum Warteraum" frage={stand.phase === "ende" ? "Neue Partie mit denselben Leuten vorbereiten?" : "Die laufende Partie geht verloren."} aktion="Zurück" onBestaetigt={() => schicke({ a: "neu" })}
            ausloeser={(auf) => <Button variant={stand.phase === "ende" ? "default" : "outline"} onClick={auf}>{stand.phase === "ende" ? "Neue Partie" : "Partie abbrechen"}</Button>} />
        )}
      </div>
    </div>
  );
}
