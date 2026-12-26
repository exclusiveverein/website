"use client";
import { useEffect, useRef, useState } from "react";
import { Bestaetigen } from "@/components/ui/bestaetigen";
import { Button } from "@/components/ui/button";
import { Konfetti } from "@/components/effekte";
import {
  anderes, anfang, dAktion, dTakt, gefunden, hinweisFehler, istBot, MAX_BOTS, startFehler, TEAM_NAME, ziel,
  type DAktion, type DStand, type Farbe, type Team, type WoerterWahl,
} from "@/lib/decknamen";
import { BEGRIFFE } from "@/lib/decknamen-begriffe";
import { ziehen } from "@/lib/decknamen-woerter";
import { alleBegriffe, extraName } from "@/lib/extra-woerter";
import { hatSpielName, INHALT, spielName } from "@/lib/inhalte";
import { StufeWahl } from "@/components/stufe-wahl";
import { mitspieler, rundUmSilvester } from "@/lib/party-kanal";
import { db } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import { PartyBuehne, RaumLeiste, RaumWahl, useRaumAusAdresse, useRestzeit, useSpielraum } from "./spielraum";

const NAME = () => spielName("decknamen", "Decknamen");
const neuerStand = () => ({ ...anfang(), thema: rundUmSilvester() ? "silvester" as const : "klassisch" as const });

/** Farben der Karten: kräftig und gut unterscheidbar, auch am Beamer. */
const FLAECHE: Record<Farbe, string> = { rot: "bg-[#c8000a] text-white", blau: "bg-[#1f5fc4] text-white", neutral: "bg-[#c9bfa6] text-black", kater: "bg-black text-white ring-2 ring-white" };
const RAND: Record<Farbe, string> = { rot: "ring-[#ff3b3b]", blau: "ring-[#4d8dff]", neutral: "ring-[#c9bfa6]", kater: "ring-white" };
const TEAM_TEXT: Record<Team, string> = { rot: "text-[#ff5c5c]", blau: "text-[#6aa2ff]" };

/** /decknamen: Raum wählen, mitspielen oder (?beamer=<raum>) das Spielfeld für alle zeigen. */
export function DecknamenSeite() {
  const { zustand, wechseln } = useRaumAusAdresse("decknamen");
  const [neu, setNeu] = useState(false);
  if (!zustand) return <p className="mx-auto max-w-6xl px-4 py-12 text-muted">Lädt …</p>;
  if (zustand.beamer && zustand.raum) return <DSpiel raum={zustand.raum} beamer neu={false} onVerlassen={() => wechseln(null)} />;
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 md:px-8">
      <h1 className="breit text-[clamp(36px,6vw,64px)] leading-none">{NAME()}</h1>
      {hatSpielName("decknamen") && <p className="mt-1 font-semibold text-primary">Bei uns: Decknamen</p>}
      <p className="mt-3 mb-8 max-w-prose text-muted">Zwei Teams, 25 Wörter. Je eine Person kennt den geheimen Plan und gibt ihrem Team Hinweise aus einem Wort und einer Zahl. Wer zuerst alle eigenen Wörter findet, gewinnt. Wer den Kater erwischt, hat sofort verloren.</p>
      {zustand.raum
        ? <DSpiel raum={zustand.raum} beamer={false} neu={neu} onVerlassen={() => { setNeu(false); wechseln(null); }} />
        : <RaumWahl spiel="decknamen" onRaum={(r, n) => { setNeu(n); wechseln(r); }} />}
    </div>
  );
}

function DSpiel({ raum, beamer, neu, onVerlassen }: { raum: string; beamer: boolean; neu: boolean; onVerlassen: () => void }) {
  const daRef = useRef<string[]>([]);
  const r = useSpielraum<DStand, DAktion>({
    spiel: "decknamen", raum, rolle: beamer ? "beamer" : "spieler",
    aktion: (s, a, von, _n, jetzt) => dAktion(s, a, von, jetzt, daRef.current),
    takt: (s, jetzt, anwesend) => dTakt(s, jetzt, anwesend, alleBegriffe(BEGRIFFE)),
  });
  const { stand, uid, host, schicke } = r;
  useEffect(() => { daRef.current = mitspieler(r.anwesend).map((p) => p.uid); });
  const eroeffnet = useRef(false);
  useEffect(() => {
    if (!neu || eroeffnet.current || !uid || stand) return;
    eroeffnet.current = true;
    r.eroeffnen(neuerStand());
  });

  // Leitung: angetippte Karte bei der Datenbank aufdecken, dann die Farbe eintragen
  const fragt = useRef<string | null>(null);
  useEffect(() => {
    if (!host || !stand || stand.ausstehend === null) return;
    const kennung = `${stand.runde}-${stand.ausstehend}`;
    if (fragt.current === kennung) return;
    fragt.current = kennung;
    const nr = stand.ausstehend;
    void db.rpc("dn_aufdecken", { raum, nr }).then(({ data }) => {
      const d = data as { ok: boolean; farbe?: Farbe; offen?: (Farbe | null)[] } | null;
      if (d?.ok && d.farbe) schicke({ a: "farbe", nr, farbe: d.farbe, offen: d.offen ?? [] });
      else fragt.current = null;
    });
  }, [host, stand, raum, schicke]);

  // Leitung: Hat ein Team einen Bot als Hinweisgeber, rechnet die Datenbank den Hinweis aus dem Plan aus
  const botFragt = useRef<string | null>(null);
  useEffect(() => {
    if (!host || !stand || stand.phase !== "hinweis" || !istBot(stand.spione[stand.dran])) return;
    const kennung = `${stand.runde}-${stand.verlauf.length}-${stand.dran}`;
    if (botFragt.current === kennung) return;
    botFragt.current = kennung;
    const team = stand.dran, stufe = stand.botStufe ?? "mittel";
    // kurz „überlegen“, damit alle mitbekommen, dass ein neuer Zug beginnt; der Timer läuft unabhängig von neuen Ständen
    setTimeout(() => {
      void db.rpc("dn_bot_hinweis", { raum, team, stufe }).then(({ data }) => {
        const d = data as { ok: boolean; wort?: string; zahl?: number } | null;
        if (d?.ok && d.wort) schicke({ a: "botHinweis", wort: d.wort, zahl: d.zahl ?? 1 });
        else botFragt.current = null;
      });
    }, 2500);
  }, [host, stand, raum, schicke]);

  // Leitung: am Ende alles aufdecken, damit jeder sieht, wo was lag
  const aufgeloest = useRef<number | null>(null);
  useEffect(() => {
    if (!host || !stand || stand.phase !== "ende" || stand.aufloesung || aufgeloest.current === stand.runde) return;
    aufgeloest.current = stand.runde;
    const zu = stand.offen.map((f, i) => (f === null ? i : -1)).filter((i) => i >= 0);
    void (async () => {
      let offen = stand.offen;
      for (const nr of zu) {
        const d = (await db.rpc("dn_aufdecken", { raum, nr })).data as { ok: boolean; offen?: (Farbe | null)[] } | null;
        if (d?.offen) offen = d.offen;
      }
      schicke({ a: "alleOffen", offen });
    })();
  }, [host, stand, raum, schicke]);

  // Hinweisgeber: geheimen Plan laden (bleibt nur auf diesem Gerät)
  const [plan, setPlan] = useState<{ runde: number; karte: Farbe[] } | null>(null);
  const binSpion = !beamer && !!uid && !!stand && (stand.spione.rot === uid || stand.spione.blau === uid);
  useEffect(() => {
    if (!binSpion || !stand || stand.phase === "warten" || plan?.runde === stand.runde) return;
    let ab = false;
    const laden = async () => {
      const d = (await db.rpc("dn_schluessel", { raum })).data as { ok: boolean; runde?: number; karte?: Farbe[] } | null;
      if (!ab && d?.ok && d.karte && d.runde === stand.runde) setPlan({ runde: d.runde, karte: d.karte });
    };
    void laden();
    const i = setInterval(() => void laden(), 3000);
    return () => { ab = true; clearInterval(i); };
  }, [binSpion, stand, plan, raum]);

  const rest = useRestzeit(stand?.bis ?? null, r.jetzt);
  const oben = beamer
    ? <>Mitspielen: {NAME()} → Raum <span className="breit text-[1.35em] tabular-nums">{raum}</span></>
    : <>Raum {raum}</>;
  const meinPlan = binSpion && plan && plan.runde === stand?.runde ? plan.karte : null;

  const buehne = (
    <PartyBuehne beamer={beamer} winter={stand?.thema === "silvester" && stand.phase === "warten"} oben={oben}>
      {!stand ? (
        <div className="m-auto text-center">
          <p className="breit text-[clamp(28px,6cqw,110px)]">{NAME()}</p>
          <p className="mt-3 text-[max(15px,1.8cqw)] font-semibold">{r.ohneLeitung ? "In diesem Raum ist gerade niemand, der ihn leitet." : r.verbunden ? "Warte auf die Leitung des Raums …" : "Verbinde …"}</p>
          {r.ohneLeitung && !beamer && <Button className="mt-5" onClick={() => r.eroeffnen(neuerStand())}>Raum selbst leiten</Button>}
        </div>
      ) : stand.phase === "warten" ? (
        <Warteraum stand={stand} raum={raum} beamer={beamer} uid={beamer ? null : uid} host={host} schicke={schicke} />
      ) : (
        <Spielfeld stand={stand} uid={beamer ? null : uid} beamer={beamer} plan={meinPlan} rest={rest} schicke={schicke} />
      )}
    </PartyBuehne>
  );
  if (beamer) return buehne;
  return (
    <div>
      <RaumLeiste raum={raum} anwesend={r.anwesend} verbunden={r.verbunden} hostWeg={r.hostWeg} onUebernehmen={r.uebernehmen} onVerlassen={onVerlassen} />
      {buehne}
      {stand && host && <Leitung stand={stand} raum={raum} schicke={schicke} />}
      {stand && !host && stand.phase === "warten" && <p className="mt-4 text-muted">{stand.spieler.find((p) => p.uid === stand.host)?.name ?? "Die Leitung"} startet das Spiel, sobald die Teams stehen.</p>}
    </div>
  );
}

/* ---------- Warteraum: Teams und Hinweisgeber ---------- */

function Warteraum({ stand, raum, beamer, uid, host, schicke }: { stand: DStand; raum: string; beamer: boolean; uid: string | null; host: boolean; schicke: (a: DAktion) => void }) {
  const ich = stand.spieler.find((p) => p.uid === uid);
  const spalte = (t: Team | null) => stand.spieler.filter((p) => p.team === t);
  return (
    <div className="my-auto grid gap-[2.5cqw]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="breit text-[clamp(30px,6cqw,130px)] leading-[.92]">{NAME()}</p>
          <p className="mt-[1cqw] max-w-[60ch] text-[max(15px,1.8cqw)] font-semibold leading-snug">
            {beamer ? "Handy raus, Spiel öffnen und mit dem Code beitreten. Dann Team wählen." : "Wähl dein Team. Pro Team gibt eine Person die Hinweise, alle anderen raten."}
          </p>
        </div>
        {beamer && (
          <div className="kante bg-white/10 px-[3cqw] py-[1.5cqw] text-center">
            <p className="text-[max(14px,1.4cqw)] font-semibold">Raum</p>
            <p className="breit text-[clamp(44px,10cqw,220px)] leading-none tabular-nums">{raum}</p>
          </div>
        )}
      </div>
      {ich && !beamer && (
        <div className="flex flex-wrap gap-2">
          {(["rot", "blau"] as Team[]).map((t) => (
            <Button key={t} variant={ich.team === t ? "default" : "outline"} className={cn(ich.team === t && (t === "blau" ? "bg-none bg-[#1f5fc4]" : ""))} onClick={() => schicke({ a: "team", uid: ich.uid, team: t })}>Team {TEAM_NAME[t]}</Button>
          ))}
          {ich.team && (stand.spione[ich.team] === ich.uid
            ? <Button variant="outline" onClick={() => schicke({ a: "spion", team: ich.team!, uid: null })}>Doch nur raten</Button>
            : <Button variant="outline" disabled={!!stand.spione[ich.team]} onClick={() => schicke({ a: "spion", team: ich.team!, uid: ich.uid })}>{stand.spione[ich.team] ? "Hinweise gibt schon jemand" : "Ich gebe die Hinweise"}</Button>)}
        </div>
      )}
      <div className="grid gap-3 @2xl:grid-cols-3">
        {([["rot", "Team Rot"], ["blau", "Team Blau"], [null, "Noch ohne Team"]] as [Team | null, string][]).map(([t, titel]) => (
          <div key={titel} className={cn("kante p-3", t === "rot" ? "bg-[#c8000a]/30" : t === "blau" ? "bg-[#1f5fc4]/35" : "bg-white/[.07]")}>
            <p className="mb-2 font-semibold">{titel}</p>
            <ul className="grid gap-1">
              {spalte(t).map((p) => (
                <li key={p.uid} className="flex flex-wrap items-center justify-between gap-2 text-[max(14px,1.4cqw)]">
                  <span className="font-semibold">{p.name}{t && stand.spione[t] === p.uid && <span className="ml-2 text-sm font-normal">gibt Hinweise</span>}</span>
                  {host && !beamer && (
                    <span className="flex gap-1">
                      {!istBot(p.uid) && (["rot", "blau"] as Team[]).filter((x) => x !== t).map((x) => <button key={x} type="button" onClick={() => schicke({ a: "team", uid: p.uid, team: x })} className="kante kante-s bg-black/40 px-2 py-0.5 text-xs font-semibold">→ {TEAM_NAME[x]}</button>)}
                      {t && stand.spione[t] !== p.uid && <button type="button" onClick={() => schicke({ a: "spion", team: t, uid: p.uid })} className="kante kante-s bg-black/40 px-2 py-0.5 text-xs font-semibold">Hinweise</button>}
                    </span>
                  )}
                </li>
              ))}
              {!spalte(t).length && <li className="text-sm text-white/70">niemand</li>}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- Spielfeld ---------- */

function Spielfeld({ stand, uid, beamer, plan, rest, schicke }: { stand: DStand; uid: string | null; beamer: boolean; plan: Farbe[] | null; rest: number | null; schicke: (a: DAktion) => void }) {
  const ich = stand.spieler.find((p) => p.uid === uid);
  const meinTeam = ich?.team ?? null;
  const binSpion = !!ich && (stand.spione.rot === ich.uid || stand.spione.blau === ich.uid);
  const darfRaten = stand.phase === "raten" && !!ich && meinTeam === stand.dran && !binSpion && stand.ausstehend === null;
  const meinVorschlag = uid ? stand.vorschlag[uid] : undefined;
  const ende = stand.phase === "ende";
  const name = (u: string | null) => stand.spieler.find((p) => p.uid === u)?.name ?? "?";
  const vorschlaege = (nr: number) => Object.entries(stand.vorschlag).filter(([u, n]) => n === nr && stand.spieler.find((p) => p.uid === u)?.team === stand.dran).map(([u]) => name(u));
  const zeigePlan = !!plan && !ende;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-[max(10px,1.6cqw)]">
      {ende && stand.gewinner && <Konfetti an />}
      <Kopf stand={stand} beamer={beamer} rest={rest} />
      {ende && stand.aufloesung && <p className="text-[max(12px,1.1cqw)] text-white/90">Gestreift: Wörter, die niemand geraten hat.</p>}
      <div className={cn("grid grid-cols-5 gap-[max(4px,0.8cqw)]", beamer && "flex-1")}>
        {stand.woerter.map((w, i) => {
          const offen = stand.offen[i], spaet = !offen && stand.aufloesung?.[i];
          const farbe = offen ?? spaet ?? null, geheim = zeigePlan && !offen ? plan![i] : null;
          const gewaehlt = meinVorschlag === i, andere = vorschlaege(i);
          return (
            <button key={`${stand.runde}-${i}`} type="button" disabled={!darfRaten || !!offen}
              onClick={() => schicke({ a: "vorschlag", nr: gewaehlt ? null : i })}
              aria-label={`${w}${offen ? `, aufgedeckt: ${farbe === "kater" ? "Kater" : farbe === "neutral" ? "Passant" : `Team ${TEAM_NAME[farbe as Team]}`}` : ""}`}
              className={cn("kante kante-s relative flex min-h-[max(52px,6.5cqw)] items-center justify-center px-1 py-2 text-center font-semibold leading-tight transition-transform",
                beamer ? "text-[clamp(13px,1.9cqw,40px)]" : "text-[clamp(11px,2.6cqw,22px)]",
                farbe ? cn(FLAECHE[farbe], spaet && "[background-image:repeating-linear-gradient(135deg,rgba(0,0,0,.38)_0_7px,transparent_7px_14px)]") : geheim ? cn("bg-[#262626] text-white ring-4 ring-inset", RAND[geheim]) : "bg-[#f2efe6] text-black",
                offen && "ani-drehen", gewaehlt && "-translate-y-1 outline outline-4 outline-[#ffd23f]", darfRaten && !offen && "hover:-translate-y-0.5")}>
              <span lang="de" className={cn("hyphens-auto break-words", farbe === "kater" && "line-through decoration-[#e30009] decoration-4")}>{w}</span>
              {farbe === "kater" && <span className="absolute right-1 top-0.5 text-[0.7em]">Kater</span>}
              {!offen && geheim === "kater" && <span className="absolute right-1 top-0.5 text-[0.7em] text-[#ff5c5c]">Kater</span>}
              {!offen && andere.length > 0 && !beamer && <span className="absolute bottom-0.5 left-1 text-[0.65em] font-bold text-[#7a5a00]">{andere.join(", ")}</span>}
            </button>
          );
        })}
      </div>
      {!beamer && ich && !ende && (
        binSpion ? <SpionPult stand={stand} plan={plan} meinTeam={meinTeam!} schicke={schicke} />
          : <RatePult stand={stand} meinTeam={meinTeam} darfRaten={darfRaten} meinVorschlag={meinVorschlag} schicke={schicke} />
      )}
      {stand.verlauf.length > 0 && (
        <details className={cn("text-[max(13px,1.2cqw)]", beamer && "hidden")} open={ende}>
          <summary className="cursor-pointer font-semibold">Hinweise bisher</summary>
          <ul className="mt-1 grid gap-0.5">
            {stand.verlauf.map((v, i) => {
              const laeuft = i === stand.verlauf.length - 1 && stand.phase === "raten";
              const tipps = v.getippt.map((g) => `${g.wort} (${g.farbe === "kater" ? "Kater" : g.farbe === "neutral" ? "Passant" : TEAM_NAME[g.farbe as Team]})`).join(", ");
              return (
                <li key={i}><b className={TEAM_TEXT[v.team]}>{TEAM_NAME[v.team]}</b>: „{v.wort}“ {v.zahl} → {tipps || (laeuft ? "" : "nichts")}{laeuft ? (tipps ? ", rät noch …" : "rät noch …") : v.schluss === "aufgehoert" ? ", dann aufgehört" : v.schluss === "zeit" ? ", dann war die Zeit um" : ""}</li>
              );
            })}
          </ul>
        </details>
      )}
    </div>
  );
}

function Kopf({ stand, beamer, rest }: { stand: DStand; beamer: boolean; rest: number | null }) {
  const name = (u: string | null) => stand.spieler.find((p) => p.uid === u)?.name ?? "?";
  const ende = stand.phase === "ende";
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
      <div className="flex gap-[max(8px,1.5cqw)]">
        {(["rot", "blau"] as Team[]).map((t) => (
          <div key={t} className={cn("kante kante-s px-[max(10px,1.4cqw)] py-[max(4px,.6cqw)]", t === "rot" ? "bg-[#c8000a]" : "bg-[#1f5fc4]", stand.dran === t && !ende && "ring-4 ring-white")}>
            <p className="text-[max(11px,1.1cqw)] font-semibold">Team {TEAM_NAME[t]}</p>
            <p className="breit text-[clamp(20px,3cqw,64px)] leading-none tabular-nums">{ziel(stand, t) - gefunden(stand, t)}</p>
            <p className="text-[max(10px,0.9cqw)]">noch offen</p>
          </div>
        ))}
      </div>
      <div key={`${stand.phase}-${stand.hinweis?.wort}-${stand.dran}`} className="ani-rein min-w-0 flex-1 text-right">
        {ende ? (
          <>
            <p className="text-[max(14px,1.5cqw)] font-semibold">{stand.grund === "kater" ? `Team ${TEAM_NAME[anderes(stand.gewinner!)]} hat den Kater erwischt.` : "Alle Wörter gefunden."}</p>
            <p className={cn("ani-pop breit origin-right text-[clamp(28px,5cqw,110px)] leading-none", TEAM_TEXT[stand.gewinner!])}>Team {TEAM_NAME[stand.gewinner!]} gewinnt</p>
            <p className="text-[max(12px,1.1cqw)] tabular-nums">Stand: Rot {stand.stand.rot}, Blau {stand.stand.blau}</p>
          </>
        ) : stand.phase === "hinweis" ? (
          <>
            <p className="text-[max(14px,1.5cqw)] font-semibold"><span className={TEAM_TEXT[stand.dran]}>Team {TEAM_NAME[stand.dran]}</span> ist dran</p>
            <p className="breit text-[clamp(22px,3.6cqw,80px)] leading-none">{name(stand.spione[stand.dran])} überlegt …</p>
          </>
        ) : stand.hinweis && (
          <>
            <p className="text-[max(14px,1.5cqw)] font-semibold"><span className={TEAM_TEXT[stand.dran]}>Team {TEAM_NAME[stand.dran]}</span> rät{stand.uebrig < 50 ? `, noch ${stand.uebrig}× tippen` : ""}</p>
            <p className="ani-pop breit origin-right text-[clamp(28px,5.5cqw,120px)] leading-none">{stand.hinweis.wort} <span className="tabular-nums">{stand.hinweis.zahl}</span></p>
          </>
        )}
        {rest !== null && !ende && <p key={rest <= 10 ? rest : "x"} className={cn("breit tabular-nums", beamer ? "text-[clamp(18px,2.4cqw,50px)]" : "text-2xl", rest <= 10 && "ani-pop text-[#ff4d4f]")}>{rest}</p>}
      </div>
    </div>
  );
}

function SpionPult({ stand, plan, meinTeam, schicke }: { stand: DStand; plan: Farbe[] | null; meinTeam: Team; schicke: (a: DAktion) => void }) {
  const [wort, setWort] = useState("");
  const [zahl, setZahl] = useState(1);
  const dran = stand.phase === "hinweis" && stand.dran === meinTeam;
  const fehler = wort.trim() ? hinweisFehler(stand.woerter, stand.offen, wort) : null;
  const meine = plan ? plan.map((f, i) => (f === meinTeam && !stand.offen[i] ? stand.woerter[i] : null)).filter(Boolean) : [];
  return (
    <div className="kante grid gap-3 bg-white/[.07] p-4">
      {!plan ? <p className="font-semibold">Lade den geheimen Plan …</p> : (
        <p className="text-sm">Nur du siehst die Farben. Eure Wörter: <b>{meine.join(", ") || "alle gefunden"}</b>. Den Kater meiden.</p>
      )}
      {dran ? (
        <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (!fehler && wort.trim()) { schicke({ a: "hinweis", wort: wort.trim(), zahl }); setWort(""); } }}>
          <label className="grid flex-1 gap-1 text-sm font-semibold">Hinweis (ein Wort)
            <input value={wort} onChange={(e) => setWort(e.target.value)} autoComplete="off" className="h-12 min-w-40 border-b-2 border-white/40 bg-white/10 px-3 text-lg text-white outline-none focus:border-white" />
          </label>
          <label className="grid gap-1 text-sm font-semibold">Wie viele
            <select value={zahl} onChange={(e) => setZahl(Number(e.target.value))} className="h-12 border-b-2 border-white/40 bg-black px-2 text-lg text-white">
              {Array.from({ length: 10 }, (_, i) => <option key={i} value={i}>{i}</option>)}
            </select>
          </label>
          <Button className="h-12" disabled={!wort.trim() || !!fehler}>Hinweis geben</Button>
          {fehler && <p className="w-full text-sm text-[#ff8a8a]">{fehler}</p>}
          <p className="w-full text-xs text-white/75">0 heißt: keins unserer Wörter passt dazu, dann darf das Team beliebig oft tippen.</p>
        </form>
      ) : <p className="text-sm text-white/85">{stand.dran === meinTeam ? "Dein Team rät gerade. Nicht verraten, was du siehst." : "Das andere Team ist dran."}</p>}
    </div>
  );
}

function RatePult({ stand, meinTeam, darfRaten, meinVorschlag, schicke }: { stand: DStand; meinTeam: Team | null; darfRaten: boolean; meinVorschlag: number | undefined; schicke: (a: DAktion) => void }) {
  const schonGetippt = !!stand.verlauf[stand.verlauf.length - 1]?.getippt.length;
  if (!meinTeam) return <p className="text-sm text-white/85">Du schaust zu.</p>;
  if (stand.phase !== "raten" || stand.dran !== meinTeam) return <p className="text-sm text-white/85">{stand.dran === meinTeam ? "Warte auf den Hinweis." : "Das andere Team ist dran."}</p>;
  return (
    <div className="kante flex flex-wrap items-center gap-2 bg-white/[.07] p-3">
      {stand.ausstehend !== null ? <p className="font-semibold">Wird aufgedeckt …</p> : meinVorschlag !== undefined ? (
        <>
          <Button className="h-12" disabled={!darfRaten} onClick={() => schicke({ a: "tippen", nr: meinVorschlag })}>„{stand.woerter[meinVorschlag]}“ aufdecken</Button>
          <Button variant="outline" className="h-12" onClick={() => schicke({ a: "vorschlag", nr: null })}>Doch nicht</Button>
        </>
      ) : <p className="text-sm">Tipp ein Wort an. Dein Team sieht deinen Vorschlag, aufgedeckt wird erst mit dem zweiten Knopf.</p>}
      <Bestaetigen titel="Zug beenden" frage="Euer Team hört für diese Runde auf zu raten." aktion="Beenden" onBestaetigt={() => schicke({ a: "passen" })}
        ausloeser={(auf) => <Button variant="outline" className="ml-auto h-12" disabled={!schonGetippt || stand.ausstehend !== null} onClick={auf}>Aufhören</Button>} />
    </div>
  );
}

/* ---------- Leitung ---------- */

function Leitung({ stand, raum, schicke }: { stand: DStand; raum: string; schicke: (a: DAktion) => void }) {
  const [fehler, setFehler] = useState<string | null>(null);
  const [laedt, setLaedt] = useState(false);
  const problem = startFehler(stand);
  const starten = async () => {
    if (problem) return;
    setLaedt(true); setFehler(null);
    const beginnt: Team = Math.random() < 0.5 ? "rot" : "blau";
    // Bots als Hinweisgeber gehen als „niemand“ an die Datenbank, dann darf nur dn_bot_hinweis ihren Hinweis ausrechnen
    const spion = (t: Team) => (istBot(stand.spione[t]) ? null : stand.spione[t]);
    const woerter = ziehen(25, Math.random, INHALT.woerter.decknamen, stand.woerterWahl ?? "allgemein");
    const { data } = await db.rpc("dn_neu", { raum, spion_rot: spion("rot"), spion_blau: spion("blau"), beginnt, woerter });
    const d = data as { ok: boolean; runde?: number; fehler?: string } | null;
    setLaedt(false);
    if (!d?.ok) { setFehler(d?.fehler ?? "Die Datenbank hat die Runde nicht angelegt."); return; }
    schicke({ a: "start", runde: d.runde!, woerter, beginnt });
  };
  return (
    <div className="kante mt-4 grid gap-4 bg-card p-5 md:grid-cols-2">
      <div className="grid content-start gap-3">
        <h2 className="breit text-xl">Leitung</h2>
        {stand.phase === "warten" && (
          <>
            <label className="grid gap-1 text-sm font-semibold">Zeit pro Zug
              <select value={stand.zeit} onChange={(e) => schicke({ a: "einstellen", zeit: Number(e.target.value) })} className="h-10 border-b-2 border-border bg-foreground/[.04] px-2">
                <option value={0}>ohne Uhr</option>
                {[60, 90, 120, 180].map((n) => <option key={n} value={n}>{n} Sekunden</option>)}
              </select>
            </label>
            <div className="grid gap-2">
              <p className="text-sm font-semibold">Bots</p>
              {(["rot", "blau"] as Team[]).map((t) => {
                const n = stand.bots?.[t] ?? 0;
                return (
                  <div key={t} className="flex items-center gap-2 text-sm">
                    <span className="w-24">Team {TEAM_NAME[t]}</span>
                    <Button size="sm" variant="outline" aria-label={`Einen Bot weniger in Team ${TEAM_NAME[t]}`} disabled={n <= 0} onClick={() => schicke({ a: "bots", team: t, anzahl: n - 1 })}>−</Button>
                    <span className="w-6 text-center font-semibold tabular-nums">{n}</span>
                    <Button size="sm" variant="outline" aria-label={`Einen Bot mehr in Team ${TEAM_NAME[t]}`} disabled={n >= MAX_BOTS} onClick={() => schicke({ a: "bots", team: t, anzahl: n + 1 })}>+</Button>
                  </div>
                );
              })}
              <p className="text-xs text-muted">Bots raten mit und können auch die Hinweise geben: in der Teamliste „Hinweise“ antippen. Den Hinweis eines Bots rechnet die Datenbank aus, auch die Leitung sieht den Plan nicht.</p>
              {((stand.bots?.rot ?? 0) + (stand.bots?.blau ?? 0) > 0) && (
                <StufeWahl wert={stand.botStufe ?? "mittel"} setzen={(st) => schicke({ a: "einstellen", botStufe: st })} titel="Stärke der Bots"
                  text={{ leicht: "Bots tippen öfter daneben, ihre Hinweise riskieren auch Wörter des anderen Teams.", mittel: "Bots geben sichere Hinweise für ein bis drei Wörter und raten danach.", schwer: "Bots suchen den Hinweis mit den meisten eigenen Wörtern und raten zügig." }[stand.botStufe ?? "mittel"]} />
              )}
            </div>
            {INHALT.woerter.decknamen.length > 0 && (
              <label className="grid gap-1 text-sm font-semibold">Wörter
                <select value={stand.woerterWahl ?? "allgemein"} onChange={(e) => schicke({ a: "einstellen", woerterWahl: e.target.value as WoerterWahl })} className="h-10 border-b-2 border-border bg-foreground/[.04] px-2">
                  <option value="allgemein">Allgemein</option>
                  <option value="gemischt">Gemischt mit {extraName()}</option>
                  <option value="extra">Nur {extraName()}</option>
                </select>
              </label>
            )}
            <div role="radiogroup" aria-label="Aussehen" className="flex gap-2">
              {(["silvester", "klassisch"] as const).map((t) => (
                <button key={t} type="button" role="radio" aria-checked={stand.thema === t} onClick={() => schicke({ a: "einstellen", thema: t })}
                  className={cn("kante kante-s px-3 py-2 text-sm font-semibold", stand.thema === t ? "bg-foreground text-background" : "bg-foreground/[.06]")}>{t === "silvester" ? "Silvester" : "Klassisch"}</button>
              ))}
            </div>
          </>
        )}
      </div>
      <div className="grid content-start gap-2">
        {stand.phase === "warten" ? (
          <>
            <Button variant="outline" onClick={() => schicke({ a: "mischen" })}>Teams zufällig einteilen</Button>
            <Button disabled={!!problem || laedt} onClick={() => void starten()}>{laedt ? "Lege Runde an …" : "Spiel starten"}</Button>
            {problem && <p className="text-sm text-muted">{problem}</p>}
          </>
        ) : stand.phase === "ende" ? (
          <>
            <Button disabled={!!problem || laedt} onClick={() => void starten()}>Nächste Runde mit denselben Teams</Button>
            <Button variant="outline" onClick={() => schicke({ a: "neu" })}>Teams neu wählen</Button>
          </>
        ) : (
          <Bestaetigen titel="Runde abbrechen" frage="Die laufende Runde geht verloren, ihr kommt zurück zur Teamwahl." aktion="Abbrechen" onBestaetigt={() => schicke({ a: "neu" })}
            ausloeser={(auf) => <Button variant="outline" onClick={auf}>Runde abbrechen</Button>} />
        )}
        {fehler && <p className="text-sm text-primary">{fehler}</p>}
        <p className="text-xs text-muted">Den geheimen Plan würfelt die Datenbank aus und gibt ihn nur den Hinweisgebern aus Fleisch und Blut. Auch die Leitung sieht ihn nicht.</p>
      </div>
    </div>
  );
}
