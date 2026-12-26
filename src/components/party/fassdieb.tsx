"use client";
import { useEffect, useRef, useState } from "react";
import { Bestaetigen } from "@/components/ui/bestaetigen";
import { Button } from "@/components/ui/button";
import { Konfetti } from "@/components/effekte";
import { StufeWahl } from "@/components/stufe-wahl";
import {
  abkuerzung, anfang, botAbkuerzung, botZiel, DORFPLATZ, fAktion, fTakt, kartenName, KNOTEN, MAX_PLAETZE, MIN_PLAETZE, ORTE, ortVon, posText, tatSatz,
  WAFFEN, WEGE, gepasst, ziele, type FAktion, type FStand, type FStatus, type Pos,
} from "@/lib/fassdieb";
import { spielName, useSpielTitel } from "@/lib/inhalte";
import { mitspieler } from "@/lib/party-kanal";
import { db } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import { PartyBuehne, RaumLeiste, RaumWahl, useRaumAusAdresse, useSpielraum } from "./spielraum";

const NAME = () => spielName("fassdieb", "Fassdieb");
const FARBEN = ["#e30009", "#ffffff", "#ffd23f", "#4da3ff", "#3ddc84", "#ff8ad8"] as const;
const BOT_PAUSE = 1300, ZEIGEN_FRIST = 46000;
type X = { typ: "sync" };
type Meine = { runde: number; platz: number; hand: string[]; gesehen: { zug: number; von: number; karte: string }[]; gezeigt: { zug: number; an: number; karte: string }[]; warte: { von: number; karten: string[] } | null };

/** /fassdieb: Raum wählen, mitspielen oder (?beamer=<raum>) die Dorfkarte für alle zeigen. */
export function FassdiebSeite() {
  const { zustand, wechseln } = useRaumAusAdresse("fassdieb");
  useSpielTitel("fassdieb", "Fassdieb");
  const [neu, setNeu] = useState(false);
  if (!zustand) return <p className="mx-auto max-w-6xl px-4 py-12 text-muted">Lädt …</p>;
  if (zustand.beamer && zustand.raum) return <FSpiel raum={zustand.raum} beamer neu={false} onVerlassen={() => wechseln(null)} />;
  return (
    <div className={cn("mx-auto px-4 py-10 md:px-8", zustand.raum ? "max-w-7xl" : "max-w-6xl")}>
      <h1 className="breit text-[clamp(36px,6vw,64px)] leading-none">{NAME()}</h1>
      <p className="mt-3 mb-8 max-w-prose text-muted">Das goldene Fass ist weg. Wer hat es weggeschafft, womit und von wo? Verdächtigt, sammelt Hinweise im Notizblock und klagt an, wenn ihr euch sicher seid. Wer falsch anklagt, ist raus.</p>
      {zustand.raum
        ? <FSpiel raum={zustand.raum} beamer={false} neu={neu} onVerlassen={() => { setNeu(false); wechseln(null); }} />
        : <RaumWahl spiel="fassdieb" onRaum={(r, n) => { setNeu(n); wechseln(r); }} />}
    </div>
  );
}

const mischen = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

function FSpiel({ raum, beamer, neu, onVerlassen }: { raum: string; beamer: boolean; neu: boolean; onVerlassen: () => void }) {
  const daRef = useRef<string[]>([]);
  const holenRef = useRef<() => void>(() => {});
  const r = useSpielraum<FStand, FAktion, X>({
    spiel: "fassdieb", raum, rolle: beamer ? "beamer" : "spieler",
    aktion: (s, a, von, _n, jetzt) => fAktion(s, a, von, jetzt, daRef.current),
    takt: (s, jetzt, da) => fTakt(s, jetzt, da),
    extra: (x) => { if (x?.typ === "sync") holenRef.current(); },
  });
  const { stand, uid, host, schicke } = r;
  useEffect(() => { daRef.current = mitspieler(r.anwesend).map((p) => p.uid); });
  const standRef = useRef(stand);
  useEffect(() => { standRef.current = stand; });
  const eroeffnet = useRef(false);
  useEffect(() => {
    if (!neu || eroeffnet.current || !uid || stand) return;
    eroeffnet.current = true;
    r.eroeffnen(anfang());
  });

  // Leitung: Stand der Datenbank holen (alle 2,5 s und sofort, wenn ein Gerät etwas gemeldet hat)
  const holt = useRef(false);
  const holen = async () => {
    if (holt.current) return;
    holt.current = true;
    try {
      const { data } = await db.rpc("fd_status", { raum });
      const d = data as (FStatus & { ok: boolean }) | null;
      if (d?.ok && standRef.current?.phase !== "warten") schicke({ a: "sync", status: d });
    } finally { holt.current = false; }
  };
  useEffect(() => { holenRef.current = () => { if (host) void holen(); }; });
  const imSpiel = stand?.phase === "spiel";
  useEffect(() => {
    if (!host || !imSpiel) return;
    const i = setInterval(() => holenRef.current(), 2500);
    return () => clearInterval(i);
  }, [host, imSpiel]);

  // Leitung: Zug in der Datenbank beenden, wenn der Stand es verlangt
  const weiterGerufen = useRef<string | null>(null);
  useEffect(() => {
    if (!host || !stand?.db || stand.weiter === null || stand.weiter !== stand.db.zug || stand.db.warte) return;
    const key = `${stand.db.runde}-${stand.weiter}`;
    if (weiterGerufen.current === key) return;
    weiterGerufen.current = key;
    void db.rpc("fd_weiter", { raum, zug: stand.weiter }).then(() => holen());
  });

  // Leitung: Wer nach 45 Sekunden noch nicht gezeigt hat, für den zeigt die Datenbank
  useEffect(() => {
    if (!host || !stand?.db?.warte) return;
    const rest = stand.db.warte.seit + ZEIGEN_FRIST - r.jetzt();
    const t = setTimeout(() => void db.rpc("fd_zeigen_zufall", { raum }).then(() => holen()), Math.max(500, rest));
    return () => clearTimeout(t);
  });

  // Leitung: Bots ziehen lassen. Was ein Bot weiß, rechnet nur die Bot-Funktion auf dem Server.
  const botSchritt = useRef<string | null>(null);
  const botOrte = useRef<{ zug: number; orte: number[] } | null>(null);
  useEffect(() => {
    if (!host || !stand?.db || stand.phase !== "spiel" || stand.db.ende || stand.weiter !== null || stand.db.warte) return;
    const p = stand.plaetze[stand.db.dran];
    if (!p?.bot) return;
    const zug = stand.db.zug, key = `${stand.db.runde}-${zug}-${stand.schritt}-${stand.wurf ?? ""}`;
    if (botSchritt.current === key) return;
    botSchritt.current = key;
    const nochmal = () => setTimeout(() => { if (botSchritt.current === key) botSchritt.current = null; }, 3000);
    const rufen = async (schritt: "start" | "raum", ort?: number) => {
      const { data, error } = await db.functions.invoke("fassdieb-bot", { body: { raum, zug, schritt, ort } });
      if (error || !data?.ok) { nochmal(); return null; }
      return data as { ok: true; typ: "ziel" | "anklage" | "verdacht"; orte?: number[] };
    };
    setTimeout(async () => {
      const s = standRef.current;
      if (!s?.db || s.db.zug !== zug) return;
      if (s.schritt === "verdacht") {
        const ort = ortVon(s.plaetze[s.db.dran].pos);
        if (ort === null) { schicke({ a: "zugEnde" }); return; }
        if (await rufen("raum", ort)) await holen();
        return;
      }
      if (s.schritt === "fertig") { schicke({ a: "zugEnde" }); return; }
      if (botOrte.current?.zug !== zug) {
        const d = await rufen("start");
        if (!d) return;
        if (d.typ === "anklage") { await holen(); return; }
        botOrte.current = { zug, orte: d.orte ?? [] };
      }
      const orte = botOrte.current!.orte, jetzt = standRef.current!;
      if (jetzt.schritt === "wuerfeln") { schicke(botAbkuerzung(jetzt, orte) ? { a: "abkuerzung" } : { a: "wuerfeln" }); return; }
      if (jetzt.schritt === "ziehen") {
        const ziel = botZiel(jetzt, orte);
        schicke(ziel ? { a: "ziehen", ziel } : { a: "zugEnde" });
      }
    }, BOT_PAUSE);
  });

  // Mitspielende: eigene Karten und was man mir gezeigt hat (nur dieses Gerät)
  const [meine, setMeine] = useState<Meine | null>(null);
  const spieleMit = !beamer && !!uid && !!stand?.plaetze.some((p) => p.id === uid);
  const nachfrage = `${stand?.db?.runde}-${stand?.db?.verlauf.length}-${stand?.db?.warte?.zeiger ?? ""}`;
  useEffect(() => {
    if (!spieleMit || stand?.phase === "warten") return;
    let ab = false;
    const laden = async () => {
      const { data } = await db.rpc("fd_meine", { raum });
      const d = data as (Meine & { ok: boolean }) | null;
      if (!ab && d?.ok) setMeine(d);
    };
    void laden();
    const i = setInterval(() => void laden(), 4000);
    return () => { ab = true; clearInterval(i); };
  }, [spieleMit, raum, nachfrage, stand?.phase]);
  const mein = meine && stand?.db && meine.runde === stand.db.runde ? meine : null;

  const oben = beamer
    ? <>Mitspielen: {NAME()} → Raum <span className="breit text-[1.35em] tabular-nums">{raum}</span></>
    : <>Raum {raum}{stand?.db && stand.phase !== "warten" && <> · Zug {stand.db.zug}</>}</>;

  const buehne = (
    <PartyBuehne beamer={beamer} oben={oben}>
      {!stand ? (
        <div className="m-auto text-center">
          <p className="breit text-[clamp(28px,6cqw,110px)]">{NAME()}</p>
          <p className="mt-3 text-[max(15px,1.8cqw)] font-semibold">{r.ohneLeitung ? "In diesem Raum ist gerade niemand, der ihn leitet." : r.verbunden ? "Warte auf die Leitung des Raums …" : "Verbinde …"}</p>
          {r.ohneLeitung && !beamer && <Button className="mt-5" onClick={() => r.eroeffnen(anfang())}>Raum selbst leiten</Button>}
        </div>
      ) : stand.phase === "warten" || !stand.db ? (
        <Warteraum stand={stand} raum={raum} beamer={beamer} />
      ) : (
        <div className={cn("grid min-h-0 flex-1 gap-[max(12px,2cqw)]", beamer ? "grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] items-start" : "@4xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]")}>
          <Dorfkarte stand={stand} uid={beamer ? null : uid} schicke={schicke} />
          {beamer ? <BeamerSeite stand={stand} /> : <Panel stand={stand} uid={uid} raum={raum} mein={mein} schicke={schicke} melden={() => { if (host) void holen(); else r.x({ typ: "sync" }); }} />}
        </div>
      )}
    </PartyBuehne>
  );
  if (beamer) return buehne;
  return (
    <div>
      <RaumLeiste raum={raum} anwesend={r.anwesend} verbunden={r.verbunden} hostWeg={r.hostWeg} onUebernehmen={r.uebernehmen} onVerlassen={onVerlassen} />
      {buehne}
      {stand && mein && stand.phase !== "warten" && <Notizblock stand={stand} raum={raum} mein={mein} />}
      {stand && host && <Leitung stand={stand} raum={raum} anwesend={mitspieler(r.anwesend).map((p) => p.uid)} schicke={schicke} />}
      {stand && !host && stand.phase === "warten" && <p className="mt-4 text-muted">{stand.spieler.find((p) => p.uid === stand.host)?.name ?? "Die Leitung"} startet das Spiel, sobald alle da sind.</p>}
    </div>
  );
}

/* ---------- Dorfkarte ---------- */

const BW = 17, BH = 9;
/** Lage eines Feldes zwischen zwei Orten, außerhalb der Ortskästen. */
function feldLage(w: number, f: number): [number, number] {
  const [a, b, l] = WEGE[w], [ax, ay] = KNOTEN[a], [bx, by] = KNOTEN[b];
  const dx = bx - ax, dy = by - ay;
  const raus = (k: number) => (k === DORFPLATZ ? 0.06 : Math.min(dx ? (BW / 2 + 1) / Math.abs(dx) : 1, dy ? (BH / 2 + 1) / Math.abs(dy) : 1));
  const t0 = raus(a), t1 = 1 - raus(b), t = t0 + ((t1 - t0) * f) / (l + 1);
  return [ax + dx * t, ay + dy * t];
}
const lage = (p: Pos): [number, number] => ("k" in p ? KNOTEN[p.k] : feldLage(p.w, p.f));

function Dorfkarte({ stand, uid, schicke }: { stand: FStand; uid: string | null; schicke: (a: FAktion) => void }) {
  const st = stand.db!;
  const dran = stand.plaetze[st.dran];
  const ichDran = !!uid && dran?.id === uid && stand.phase === "spiel";
  const moeglich = ichDran && stand.schritt === "ziehen"
    ? (stand.modus === "schnell" ? ORTE.map((_, k) => ({ k })).filter((p) => p.k !== ortVon(dran.pos)) : stand.wurf ? ziele(dran.pos, stand.wurf, stand.startOrt) : [])
    : [];
  const ziel = new Set(moeglich.map(posText));
  const ziehen = (p: Pos) => { if (ziel.has(posText(p))) schicke({ a: "ziehen", ziel: p }); };
  // Figuren auf derselben Stelle nebeneinander
  const gruppen = new Map<string, number[]>();
  stand.plaetze.forEach((p, i) => { const t = posText(p.pos); gruppen.set(t, [...(gruppen.get(t) ?? []), i]); });
  return (
    <div className="kante relative w-full bg-[#0d1a10]">
      <svg viewBox="0 0 100 64" className="block w-full" role="img" aria-label="Dorfkarte mit Orten und Wegen">
        {WEGE.map(([a, b], w) => <line key={w} x1={KNOTEN[a][0]} y1={KNOTEN[a][1]} x2={KNOTEN[b][0]} y2={KNOTEN[b][1]} stroke="#ffffff" strokeOpacity={0.12} strokeWidth={0.6} />)}
        {stand.modus === "karte" && WEGE.flatMap(([, , l], w) => Array.from({ length: l }, (_, k) => {
          const p: Pos = { w, f: k + 1 }, [x, y] = feldLage(w, k + 1), an = ziel.has(posText(p));
          return (
            <g key={`${w}-${k}`} className={an ? "cursor-pointer" : undefined} onClick={() => ziehen(p)} role={an ? "button" : undefined} aria-label={an ? "Hierhin ziehen" : undefined}>
              {an && <circle cx={x} cy={y} r={3.4} fill="transparent" />}
              <circle cx={x} cy={y} r={an ? 1.7 : 1.2} fill={an ? "#ffd23f" : "#ffffff"} fillOpacity={an ? 1 : 0.35} />
            </g>
          );
        }))}
        <g>
          <circle cx={KNOTEN[DORFPLATZ][0]} cy={KNOTEN[DORFPLATZ][1]} r={3.2} fill={ziel.has(`k${DORFPLATZ}`) ? "#ffd23f" : "#1f3a24"} stroke="#ffffff" strokeOpacity={0.5} strokeWidth={0.4}
            className={ziel.has(`k${DORFPLATZ}`) ? "cursor-pointer" : undefined} onClick={() => ziehen({ k: DORFPLATZ })} />
          <text x={KNOTEN[DORFPLATZ][0]} y={KNOTEN[DORFPLATZ][1] + 5.6} textAnchor="middle" fontSize={2.2} fill="#ffffff" fillOpacity={0.8}>Dorfplatz</text>
        </g>
        {ORTE.map((o, k) => {
          const [x, y] = KNOTEN[k], an = ziel.has(`k${k}`), ab = abkuerzung(k);
          const s = 1.6, l = x - BW / 2, t = y - BH / 2;
          return (
            <g key={k} className={an ? "cursor-pointer" : undefined} onClick={() => ziehen({ k })} role={an ? "button" : undefined} aria-label={an ? `Zum Ort ${o.name}` : undefined}>
              <polygon points={`${l + s},${t} ${l + BW},${t} ${l + BW},${t + BH - s} ${l + BW - s},${t + BH} ${l},${t + BH} ${l},${t + s}`}
                fill={an ? "#ffd23f" : "#7a0006"} stroke={an ? "#ffffff" : "#e30009"} strokeWidth={an ? 0.6 : 0.3} />
              <text x={x} y={y + (ab !== null && stand.modus === "karte" ? -0.3 : 1.1)} textAnchor="middle" fontSize={o.name.length > 9 ? 2.8 : 3.2} fontWeight={800} fill={an ? "#000000" : "#ffffff"}>{o.name}</text>
              {ab !== null && stand.modus === "karte" && <text x={x} y={y + 3} textAnchor="middle" fontSize={2} fill={an ? "#000000" : "#ffffff"} fillOpacity={0.9}>↔ {ORTE[ab].name}</text>}
            </g>
          );
        })}
        {[...gruppen].map(([, liste]) => liste.map((i, k) => {
          const p = stand.plaetze[i], [x, y] = lage(p.pos), versatz = (k - (liste.length - 1) / 2) * 3.4;
          const im = "k" in p.pos && p.pos.k < ORTE.length;
          const raus = st.raus.includes(i);
          return (
            <g key={p.id} opacity={raus ? 0.45 : 1}>
              <circle cx={x + versatz} cy={y + (im ? -BH / 2 - 2 : 0)} r={1.9} fill={FARBEN[i % FARBEN.length]} stroke={i === st.dran ? "#ffffff" : "#000000"} strokeWidth={i === st.dran ? 0.6 : 0.3} />
              <text x={x + versatz} y={y + (im ? -BH / 2 - 2 : 0) + 0.8} textAnchor="middle" fontSize={2.3} fontWeight={800} fill="#000000">{p.name.slice(0, 1).toUpperCase()}</text>
            </g>
          );
        }))}
      </svg>
      {stand.wurf && stand.schritt === "ziehen" && <p className="absolute right-3 top-2 text-sm font-semibold">Gewürfelt: <span className="breit text-xl">{stand.wurf}</span></p>}
    </div>
  );
}

/* ---------- Seitenleiste ---------- */

function Spielerliste({ stand, gross }: { stand: FStand; gross: boolean }) {
  const st = stand.db!;
  return (
    <ul className={cn("grid gap-1", gross ? "text-[max(14px,1.5cqw)]" : "text-sm")}>
      {stand.plaetze.map((p, i) => (
        <li key={p.id} className={cn("flex items-center justify-between gap-2", st.raus.includes(i) && "line-through opacity-60")}>
          <span className="font-semibold"><span aria-hidden className="mr-2 inline-block size-3 rounded-full align-middle" style={{ background: FARBEN[i % FARBEN.length] }} />{p.name}{i === st.dran && !st.ende ? " · ist dran" : ""}</span>
          <span className="tabular-nums">{st.anzahl[i]} Karten{p.pos && "k" in p.pos && p.pos.k < ORTE.length ? ` · ${ORTE[p.pos.k].name}` : ""}</span>
        </li>
      ))}
    </ul>
  );
}

function LetzterVerdacht({ stand, gross }: { stand: FStand; gross: boolean }) {
  const st = stand.db!, e = [...st.verlauf].reverse().find((x) => x.typ === "verdacht");
  if (!e) return null;
  const pass = gepasst(e, stand.plaetze.length);
  const name = (i: number | null | undefined) => (i === null || i === undefined ? "" : stand.plaetze[i]?.name ?? "?");
  return (
    <div className={cn("kante bg-white/[.07] p-3", gross && "p-[1.5cqw]")}>
      <p className={cn("font-semibold", gross ? "text-[max(14px,1.3cqw)]" : "text-xs")}>{name(e.von)} verdächtigt</p>
      <p className={cn("breit leading-snug", gross ? "text-[max(18px,2.2cqw)]" : "text-lg")}>{tatSatz(e.karten, st.verdaechtige)}?</p>
      <p className={cn("mt-1 font-semibold", gross ? "text-[max(14px,1.5cqw)]" : "text-sm")}>
        {e.zeiger === null || e.zeiger === undefined ? "Niemand konnte eine Karte zeigen." : st.warte && st.warte.zeiger === e.zeiger ? `${name(e.zeiger)} sucht eine Karte aus …` : `${name(e.zeiger)} hat eine Karte gezeigt.`}
      </p>
      {pass.length > 0 && e.zeiger !== null && e.zeiger !== undefined && (
        <p className={cn("text-white/75", gross ? "text-[max(12px,1.1cqw)]" : "text-xs")}>Gepasst: {pass.map(name).join(", ")}</p>
      )}
    </div>
  );
}

function Ende({ stand }: { stand: FStand }) {
  const st = stand.db!;
  return (
    <div className="kante relative grid gap-2 overflow-hidden bg-white/[.08] p-4">
      <Konfetti an={st.sieger !== null} />
      <p className="breit text-2xl">{st.sieger !== null ? `${stand.plaetze[st.sieger]?.name} hat den Fall gelöst!` : "Niemand hat den Fall gelöst."}</p>
      {st.loesung && <p className="text-lg font-semibold">{tatSatz(st.loesung, st.verdaechtige)}.</p>}
      {st.haende && (
        <ul className="mt-1 grid gap-1 text-sm">
          {stand.plaetze.map((p, i) => (
            <li key={p.id}><span className="font-semibold">{p.name}:</span> {(st.haende![i] ?? []).map((k) => kartenName(k, st.verdaechtige)).join(", ") || "keine Karten"}</li>
          ))}
          {st.offen.length > 0 && <li><span className="font-semibold">Offen:</span> {st.offen.map((k) => kartenName(k, st.verdaechtige)).join(", ")}</li>}
        </ul>
      )}
    </div>
  );
}

function BeamerSeite({ stand }: { stand: FStand }) {
  const st = stand.db!, dran = stand.plaetze[st.dran];
  return (
    <div className="grid content-start gap-[1.5cqw]">
      {st.ende ? <Ende stand={stand} /> : <p className="breit text-[max(20px,2.6cqw)]">{dran?.name} ist dran</p>}
      <LetzterVerdacht stand={stand} gross />
      <Spielerliste stand={stand} gross />
      {st.offen.length > 0 && <p className="text-[max(13px,1.2cqw)] font-semibold">Offen auf dem Tisch: {st.offen.map((k) => kartenName(k, st.verdaechtige)).join(", ")}</p>}
      <ul className="grid gap-0.5 text-[max(13px,1.15cqw)] text-white/90">{stand.log.slice(-5).reverse().map((t, k) => <li key={k}>{t}</li>)}</ul>
    </div>
  );
}

function KartenWahl({ st, wo, onFertig, knopf }: { st: FStatus; wo: number | null; onFertig: (k: string[]) => void; knopf: string }) {
  const [v, setV] = useState("v0"), [w, setW] = useState("w0"), [o, setO] = useState(wo === null ? "o0" : `o${wo}`);
  const auswahl = "h-11 w-full border-b-2 border-white/30 bg-white/10 px-2 text-white";
  return (
    <form className="grid gap-2" onSubmit={(e) => { e.preventDefault(); onFertig([v, w, wo === null ? o : `o${wo}`]); }}>
      <label className="grid gap-1 text-sm font-semibold">Wer
        <select value={v} onChange={(e) => setV(e.target.value)} className={auswahl}>{st.verdaechtige.map((n, i) => <option key={i} value={`v${i}`} className="text-black">{n}</option>)}</select>
      </label>
      <label className="grid gap-1 text-sm font-semibold">Womit
        <select value={w} onChange={(e) => setW(e.target.value)} className={auswahl}>{WAFFEN.map((x, i) => <option key={i} value={`w${i}`} className="text-black">{x.name}</option>)}</select>
      </label>
      {wo === null
        ? <label className="grid gap-1 text-sm font-semibold">Von wo
            <select value={o} onChange={(e) => setO(e.target.value)} className={auswahl}>{ORTE.map((x, i) => <option key={i} value={`o${i}`} className="text-black">{x.name}</option>)}</select>
          </label>
        : <p className="text-sm font-semibold">Von wo: {ORTE[wo].name} (hier stehst du)</p>}
      <Button className="h-12">{knopf}</Button>
    </form>
  );
}

function Panel({ stand, uid, raum, mein, schicke, melden }: {
  stand: FStand; uid: string | null; raum: string; mein: Meine | null; schicke: (a: FAktion) => void; melden: () => void;
}) {
  const st = stand.db!;
  const ichPlatz = stand.plaetze.findIndex((p) => p.id === uid);
  const dran = stand.plaetze[st.dran];
  const ichDran = ichPlatz >= 0 && ichPlatz === st.dran && !st.ende;
  const [meldung, setMeldung] = useState<string | null>(null);
  const [anklagen, setAnklagen] = useState<string[] | null>(null);
  const [anklageOffen, setAnklageOffen] = useState(false);
  const name = (i: number) => stand.plaetze[i]?.name ?? "?";
  const hier = ichPlatz >= 0 ? ortVon(stand.plaetze[ichPlatz].pos) : null;
  const meinVerdacht = st.verlauf.find((e) => e.typ === "verdacht" && e.zug === st.zug && e.von === ichPlatz);
  const gezeigtMir = meinVerdacht ? mein?.gesehen.find((g) => g.zug === st.zug) : undefined;
  const gezeigtJetzt = mein?.gezeigt.find((g) => g.zug === st.zug);
  const meinZug = gezeigtJetzt ? st.verlauf.find((e) => e.typ === "verdacht" && e.zug === st.zug) : undefined;
  const rpc = async (fn: "fd_verdacht" | "fd_anklage", karten: string[]) => {
    const { data } = await db.rpc(fn, { raum, zug: st.zug, karten });
    const d = data as { ok: boolean; fehler?: string; richtig?: boolean } | null;
    if (!d?.ok) setMeldung(d?.fehler ?? "Hat nicht geklappt, bitte noch einmal.");
    else { setMeldung(fn === "fd_anklage" ? (d.richtig ? "Richtig! Du hast den Fall gelöst." : "Leider falsch. Du bist raus, musst aber weiter Karten zeigen.") : null); melden(); }
  };
  const zeigen = async (karte: string) => {
    const { data } = await db.rpc("fd_zeigen", { raum, karte });
    if ((data as { ok: boolean } | null)?.ok) melden(); else setMeldung("Zeigen hat nicht geklappt, bitte noch einmal.");
  };

  if (st.ende) return <div className="grid content-start gap-4"><Ende stand={stand} /><Spielerliste stand={stand} gross={false} /></div>;
  const anklageKnopf = ichDran && !st.warte && !st.raus.includes(ichPlatz) && (
    <Button variant="outline" className="border-white/40 bg-transparent text-white hover:bg-white/10" onClick={() => setAnklageOffen((x) => !x)}>{anklageOffen ? "Doch nicht anklagen" : "Anklagen"}</Button>
  );
  return (
    <div className="grid min-w-0 content-start gap-4">
      {mein?.warte && (
        <div className="kante ani-pop grid gap-2 bg-[#ffd23f] p-4 text-black">
          <p className="font-semibold">{name(mein.warte.von)} fragt nach einer deiner Karten. Welche zeigst du?</p>
          <div className="flex flex-wrap gap-2">{mein.warte.karten.map((k) => <Button key={k} className="h-11" onClick={() => void zeigen(k)}>{kartenName(k, st.verdaechtige)}</Button>)}</div>
          <p className="text-xs">Nur {name(mein.warte.von)} sieht, welche Karte du zeigst.</p>
        </div>
      )}
      <div className="kante grid gap-3 bg-white/[.06] p-4">
        {ichPlatz < 0 ? <p className="font-semibold">Du schaust zu.</p>
          : !ichDran ? (
            <>
              <p className="font-semibold">{dran?.name} ist dran.{st.raus.includes(ichPlatz) ? " Du bist raus, zeigst aber weiter Karten." : ""}</p>
              {gezeigtJetzt && <p className="text-sm">Du hast {name(gezeigtJetzt.an)} die Karte {kartenName(gezeigtJetzt.karte, st.verdaechtige)} gezeigt{(mein?.hand.filter((k) => meinZug?.karten.includes(k)).length ?? 0) === 1 ? ", deine einzige passende" : ""}.</p>}
            </>
          )
          : anklageOffen ? (
            <div className="grid gap-2">
              <p className="font-semibold">Wer hat das goldene Fass weggeschafft? Wer falsch anklagt, ist raus.</p>
              <KartenWahl st={st} wo={null} knopf="Anklage prüfen" onFertig={(k) => setAnklagen(k)} />
              <Bestaetigen titel="Wirklich anklagen?" frage={anklagen ? `${tatSatz(anklagen, st.verdaechtige)}. Wenn das falsch ist, bist du raus.` : ""} aktion="Anklagen"
                onBestaetigt={() => { if (anklagen) void rpc("fd_anklage", anklagen); setAnklageOffen(false); setAnklagen(null); }}
                ausloeser={(auf) => <AutoOeffnen offen={!!anklagen} auf={auf} />} />
              {anklageKnopf}
            </div>
          ) : stand.schritt === "wuerfeln" ? (
            <div className="flex flex-wrap gap-2">
              <Button key={st.zug} className="ani-leuchten h-14 min-w-40 text-xl" onClick={() => schicke({ a: "wuerfeln" })}>Würfeln</Button>
              {hier !== null && abkuerzung(hier) !== null && <Button className="h-14" variant="outline" onClick={() => schicke({ a: "abkuerzung" })}>Abkürzung: {ORTE[abkuerzung(hier)!].name}</Button>}
              {anklageKnopf}
            </div>
          ) : stand.schritt === "ziehen" ? (
            <div className="grid gap-2">
              {stand.modus === "schnell" ? (
                <>
                  <p className="font-semibold">Wohin gehst du?</p>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">{ORTE.map((o, k) => <Button key={k} variant="outline" disabled={k === hier} className="h-11 border-white/30 bg-transparent text-white hover:bg-white/10" onClick={() => schicke({ a: "ziehen", ziel: { k } })}>{o.name}</Button>)}</div>
                </>
              ) : <p className="font-semibold">Du hast eine {stand.wurf} gewürfelt. Tippe auf der Karte auf einen gelben Ort oder ein Feld.</p>}
              <div className="flex flex-wrap gap-2">
                {stand.modus === "karte" && <Button variant="outline" className="border-white/40 bg-transparent text-white hover:bg-white/10" onClick={() => schicke({ a: "zugEnde" })}>Stehen bleiben</Button>}
                {anklageKnopf}
              </div>
            </div>
          ) : stand.schritt === "verdacht" && hier !== null ? (
            <div className="grid gap-2">
              <p className="font-semibold">Du bist am Ort {ORTE[hier].name}. Wen verdächtigst du?</p>
              <KartenWahl key={`${st.zug}-${hier}`} st={st} wo={hier} knopf="Verdächtigen" onFertig={(k) => void rpc("fd_verdacht", k)} />
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" className="border-white/40 bg-transparent text-white hover:bg-white/10" onClick={() => schicke({ a: "zugEnde" })}>Ohne Verdacht weiter</Button>
                {anklageKnopf}
              </div>
            </div>
          ) : (
            <div className="grid gap-2">
              {meinVerdacht && (meinVerdacht.zeiger === null || meinVerdacht.zeiger === undefined
                ? <p className="font-semibold">Niemand konnte etwas zeigen. Hast du die Karten nicht selbst, ist das eine heiße Spur.</p>
                : gezeigtMir
                  ? <p className="ani-pop kante bg-[#ffd23f] p-3 font-semibold text-black">{name(gezeigtMir.von)} zeigt dir: <span className="breit text-xl">{kartenName(gezeigtMir.karte, st.verdaechtige)}</span></p>
                  : <p className="font-semibold">{name(meinVerdacht.zeiger)} sucht eine Karte für dich aus …</p>)}
              <div className="flex flex-wrap gap-2">
                <Button className="h-12" disabled={!!st.warte} onClick={() => schicke({ a: "zugEnde" })}>Zug beenden</Button>
                {anklageKnopf}
              </div>
            </div>
          )}
        {meldung && <p className="text-sm font-semibold" role="status">{meldung}</p>}
      </div>
      {mein && (
        <div className="grid gap-1.5">
          <p className="text-sm font-semibold">Deine Karten</p>
          <div className="flex flex-wrap gap-1.5">{mein.hand.map((k) => <span key={k} className="kante kante-s bg-white/15 px-2.5 py-1 text-sm font-semibold">{kartenName(k, st.verdaechtige)}</span>)}</div>
          {st.offen.length > 0 && <p className="text-xs">Offen auf dem Tisch: {st.offen.map((k) => kartenName(k, st.verdaechtige)).join(", ")}</p>}
        </div>
      )}
      <LetzterVerdacht stand={stand} gross={false} />
      <Spielerliste stand={stand} gross={false} />
      <details className="text-sm">
        <summary className="cursor-pointer font-semibold">Verlauf</summary>
        <ul className="mt-2 grid gap-0.5 text-white/90">{[...stand.log].reverse().map((t, k) => <li key={k}>{t}</li>)}</ul>
      </details>
    </div>
  );
}

/** Öffnet den Bestätigungsdialog, sobald eine Anklage gewählt ist. */
function AutoOeffnen({ offen, auf }: { offen: boolean; auf: () => void }) {
  useEffect(() => { if (offen) auf(); }, [offen, auf]);
  return null;
}

/* ---------- Notizblock ---------- */

type Marke = "" | "x" | "?";
function Notizblock({ stand, raum, mein }: { stand: FStand; raum: string; mein: Meine }) {
  const st = stand.db!;
  const schluessel = `fassdieb-notiz-${raum}-${st.runde}`;
  const [marken, setMarken] = useState<Record<string, Marke>>({});
  useEffect(() => { const t = setTimeout(() => { try { setMarken(JSON.parse(localStorage.getItem(schluessel) ?? "{}")); } catch { setMarken({}); } }, 0); return () => clearTimeout(t); }, [schluessel]);
  const setzen = (k: string) => {
    const n = { ...marken, [k]: (marken[k] === "" || !marken[k] ? "x" : marken[k] === "x" ? "?" : "") as Marke };
    setMarken(n);
    try { localStorage.setItem(schluessel, JSON.stringify(n)); } catch { /* egal */ }
  };
  const herkunft = (k: string) => {
    if (mein.hand.includes(k)) return "deine Karte";
    if (st.offen.includes(k)) return "offen";
    const g = mein.gesehen.find((x) => x.karte === k);
    return g ? `bei ${stand.plaetze[g.von]?.name ?? "?"}` : "";
  };
  const gruppen: [string, string[]][] = [
    ["Wer", st.verdaechtige.map((_, i) => `v${i}`)],
    ["Womit", WAFFEN.map((_, i) => `w${i}`)],
    ["Von wo", ORTE.map((_, i) => `o${i}`)],
  ];
  return (
    <section className="kante mt-4 bg-card p-5" aria-label="Notizblock">
      <h2 className="breit text-xl">Notizblock</h2>
      <p className="mt-1 text-sm text-muted">Bleibt nur auf diesem Gerät. Eigene, offene und gezeigte Karten trägt das Spiel selbst ein. Antippen: ✗ ausgeschlossen, ? Verdacht.</p>
      <div className="mt-3 grid gap-4 sm:grid-cols-3">
        {gruppen.map(([titel, karten]) => (
          <div key={titel}>
            <p className="mb-1 text-sm font-semibold">{titel}</p>
            <ul className="grid gap-1">
              {karten.map((k) => {
                const h = herkunft(k), m = marken[k] ?? "";
                return (
                  <li key={k}>
                    <button type="button" onClick={() => setzen(k)} disabled={!!h}
                      className={cn("kante kante-s flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left text-sm",
                        h ? "bg-foreground/[.04] text-muted line-through" : m === "x" ? "bg-foreground/[.04] text-muted line-through" : m === "?" ? "bg-[#ffd23f]/25 font-semibold" : "bg-foreground/[.07]")}>
                      <span>{kartenName(k, st.verdaechtige)}</span>
                      <span className="text-xs no-underline">{h || (m === "x" ? "✗" : m === "?" ? "?" : "")}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      {mein.gezeigt.length > 0 && (
        <p className="mt-3 text-xs text-muted">Du hast gezeigt: {[...new Set(mein.gezeigt.map((g) => g.karte))].map((k) =>
          `${kartenName(k, st.verdaechtige)} an ${[...new Set(mein.gezeigt.filter((g) => g.karte === k).map((g) => stand.plaetze[g.an]?.name ?? "?"))].join(" und ")}`).join(", ")}</p>
      )}
    </section>
  );
}

/* ---------- Warteraum und Leitung ---------- */

function Warteraum({ stand, raum, beamer }: { stand: FStand; raum: string; beamer: boolean }) {
  return (
    <div className="my-auto grid gap-[3cqw] @3xl:grid-cols-[1fr_auto] @3xl:items-end">
      <div>
        <p className="breit text-[clamp(32px,7cqw,150px)] leading-[.92]">{NAME()}</p>
        <p className="mt-[1.5cqw] max-w-[60ch] text-[max(15px,1.9cqw)] font-semibold leading-snug">
          {beamer ? "Handy raus, Spiel öffnen und mit dem Code beitreten." : "Das goldene Fass ist weg. Wer war es, womit und von wo?"}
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

function Leitung({ stand, raum, anwesend, schicke }: { stand: FStand; raum: string; anwesend: string[]; schicke: (a: FAktion) => void }) {
  const [fehler, setFehler] = useState<string | null>(null);
  const [startet, setStartet] = useState(false);
  const menschen = stand.spieler.filter((p) => anwesend.includes(p.uid));
  const zahl = menschen.length + stand.bots;
  const starten = async () => {
    setStartet(true); setFehler(null);
    try {
      const plaetze = mischen([...menschen.map((p) => ({ id: p.uid, bot: false })), ...Array.from({ length: stand.bots }, (_, k) => ({ id: `bot-${k + 1}`, bot: true }))]);
      const { data } = await db.rpc("fd_neu", { raum, plaetze, stufe: stand.botStufe });
      const d = data as { ok: boolean; fehler?: string; plaetze?: { id: string; name: string; bot: boolean }[] } | null;
      if (!d?.ok || !d.plaetze) { setFehler(d?.fehler ?? "Start hat nicht geklappt."); return; }
      const s = (await db.rpc("fd_status", { raum })).data as (FStatus & { ok: boolean }) | null;
      if (!s?.ok) { setFehler("Start hat nicht geklappt."); return; }
      schicke({ a: "start", plaetze: d.plaetze, status: s });
    } finally { setStartet(false); }
  };
  const dran = stand.db ? stand.plaetze[stand.db.dran] : null;
  const dranWeg = !!dran && !dran.bot && !anwesend.includes(dran.id);
  return (
    <div className="kante mt-4 grid gap-5 bg-card p-5 md:grid-cols-2">
      <div className="grid content-start gap-4">
        <h2 className="breit text-xl">Einstellungen</h2>
        {stand.phase === "warten" ? (
          <>
            <div role="radiogroup" aria-label="Spielweise" className="flex flex-wrap gap-2">
              {([["karte", "Dorfkarte mit Würfel"], ["schnell", "Schnell: Ort frei wählen"]] as const).map(([m, t]) => (
                <button key={m} type="button" role="radio" aria-checked={stand.modus === m} onClick={() => schicke({ a: "einstellen", modus: m })}
                  className={cn("kante kante-s px-3 py-2 text-sm font-semibold", stand.modus === m ? "bg-foreground text-background" : "bg-foreground/[.06]")}>{t}</button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm font-semibold">Bots</span>
              <Button size="sm" variant="outline" aria-label="Einen Bot weniger" disabled={stand.bots === 0} onClick={() => schicke({ a: "einstellen", bots: stand.bots - 1 })}>−</Button>
              <span className="w-6 text-center font-semibold tabular-nums">{stand.bots}</span>
              <Button size="sm" variant="outline" aria-label="Einen Bot mehr" disabled={stand.bots >= MAX_PLAETZE - 1} onClick={() => schicke({ a: "einstellen", bots: stand.bots + 1 })}>+</Button>
            </div>
            {stand.bots > 0 && <StufeWahl titel="Stärke der Bots" wert={stand.botStufe} setzen={(botStufe) => schicke({ a: "einstellen", botStufe })}
              text={{ leicht: "Bots merken sich nur, was man ihnen zeigt, und raten auch mal ins Blaue.", mittel: "Bots schließen aus ihren eigenen Fragen, wer welche Karte haben muss.", schwer: "Bots werten jede Frage am Tisch aus und lösen den Fall oft in wenigen Runden." }[stand.botStufe]} />}
          </>
        ) : <p className="text-sm text-muted">{stand.modus === "karte" ? "Dorfkarte mit Würfel" : "Schnell: Ort frei wählen"}, Bots {stand.botStufe === "leicht" ? "leicht" : stand.botStufe === "schwer" ? "schwer" : "mittel"}.</p>}
      </div>
      <div className="grid content-start gap-3">
        {stand.phase === "warten" ? (
          <>
            <Button disabled={zahl < MIN_PLAETZE || zahl > MAX_PLAETZE || !menschen.length || startet} onClick={() => void starten()}>
              {zahl < MIN_PLAETZE ? "Mindestens drei Plätze (Bots zählen mit)" : zahl > MAX_PLAETZE ? "Höchstens sechs Plätze" : startet ? "Karten werden gemischt …" : `Spiel starten mit ${zahl}`}
            </Button>
            {fehler && <p className="text-sm font-semibold text-primary" role="alert">{fehler}</p>}
            <p className="text-sm text-muted">Verdächtig sind sechs Spitznamen aus dem Verein. Die Datenbank mischt die Karten, niemand sieht fremde Karten, auch die Leitung nicht.</p>
          </>
        ) : (
          <>
            {dranWeg && !stand.db?.warte && stand.weiter === null && <Button variant="outline" onClick={() => schicke({ a: "ueberspringen" })}>{dran!.name} ist nicht da: Zug überspringen</Button>}
            <Bestaetigen titel="Zurück zum Warteraum" frage={stand.phase === "ende" ? "Neue Partie mit denselben Leuten vorbereiten?" : "Die laufende Partie geht verloren."} aktion="Zurück" onBestaetigt={() => schicke({ a: "neu" })}
              ausloeser={(auf) => <Button variant={stand.phase === "ende" ? "default" : "outline"} onClick={auf}>{stand.phase === "ende" ? "Neue Partie" : "Partie abbrechen"}</Button>} />
          </>
        )}
      </div>
    </div>
  );
}
