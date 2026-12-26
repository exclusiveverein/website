"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bestaetigen } from "@/components/ui/bestaetigen";
import { Button } from "@/components/ui/button";
import { mitspieler, rundUmSilvester } from "@/lib/party-kanal";
import { mischen } from "@/lib/partywoerter";
import { malKategorien, malListe, malName } from "@/lib/extra-woerter";
import {
  anfang, aufgedeckt, BREITEN, FARBEN, luecken, mAktion, mTakt, pruefwert,
  type MAktion, type MExtra, type MStand, type Strich,
} from "@/lib/montagsmaler";
import { cn } from "@/lib/utils";
import { StufeWahl } from "@/components/stufe-wahl";
import { Konfetti, ZaehlZahl } from "@/components/effekte";
import { PartyBuehne, RaumLeiste, RaumWahl, useRaumAusAdresse, useRestzeit, useSpielraum } from "./spielraum";

const B = 1000, H = 750;

/** /montagsmaler: Raum wählen, mitspielen oder (?beamer=<raum>) die Tafel für alle zeigen. */
export function MontagsmalerSeite() {
  const { zustand, wechseln } = useRaumAusAdresse("montagsmaler");
  const [neu, setNeu] = useState(false);
  if (!zustand) return <p className="mx-auto max-w-6xl px-4 py-12 text-muted">Lädt …</p>;
  if (zustand.beamer && zustand.raum) return <MSpiel raum={zustand.raum} beamer neu={false} onVerlassen={() => wechseln(null)} />;
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 md:px-8">
      <h1 className="breit text-[clamp(36px,6vw,64px)] leading-none">Montagsmaler</h1>
      <p className="mt-3 mb-8 max-w-prose text-muted">Eine Person malt am Handy, alle anderen raten am Handy oder rufen laut. Der Beamer zeigt die Tafel live. Wer schneller rät, bekommt mehr Punkte.</p>
      {zustand.raum
        ? <MSpiel raum={zustand.raum} beamer={false} neu={neu} onVerlassen={() => { setNeu(false); wechseln(null); }} />
        : <RaumWahl spiel="montagsmaler" onRaum={(r, n) => { setNeu(n); wechseln(r); }} />}
    </div>
  );
}

function MSpiel({ raum, beamer, neu, onVerlassen }: { raum: string; beamer: boolean; neu: boolean; onVerlassen: () => void }) {
  const [striche] = useState(() => new Map<string, Strich>());
  const zugRef = useRef(-1);
  const [bildV, setBildV] = useState(0);
  const neuZeichnen = () => setBildV((v) => v + 1);
  const ichZeichne = useRef(false);
  const xRef = useRef<(x: MExtra) => void>(() => {});
  const daRef = useRef<string[]>([]);

  const r = useSpielraum<MStand, MAktion, MExtra>({
    spiel: "montagsmaler", raum, rolle: beamer ? "beamer" : "spieler",
    aktion: (s, a, von, name, jetzt) => mAktion(s, a, von, name, jetzt, daRef.current),
    takt: mTakt,
    extra: (x) => {
      if (ichZeichne.current || x.z < zugRef.current) return;
      const m = striche;
      if (x.z > zugRef.current) { m.clear(); zugRef.current = x.z; }
      if (x.x === "teil") { const s = m.get(x.id); if (s) s.p.push(...x.p); else m.set(x.id, { id: x.id, f: x.f, b: x.b, p: [...x.p] }); }
      else if (x.x === "zurueck") m.delete(x.id);
      else if (x.x === "leeren") m.clear();
      else { if (x.erst) m.clear(); for (const s of x.s) m.set(s.id, s); }
      neuZeichnen();
    },
    hallo: () => {
      if (!ichZeichne.current) return;
      const alle = [...striche.values()];
      for (let i = 0; i === 0 || i < alle.length; i += 40) xRef.current({ x: "bild", z: zugRef.current, s: alle.slice(i, i + 40), erst: i === 0 });
    },
  });
  const { stand, uid } = r;
  useEffect(() => { xRef.current = r.x; daRef.current = mitspieler(r.anwesend).map((p) => p.uid); });
  const zeichner = !!stand && !!uid && stand.zeichner === uid && !beamer;
  useEffect(() => { ichZeichne.current = zeichner && stand?.phase === "malen"; });

  // Neuer Zug: Tafel leeren
  const zug = stand?.zug ?? -1;
  useEffect(() => {
    if (zug > zugRef.current) { striche.clear(); zugRef.current = zug; const t = setTimeout(neuZeichnen, 0); return () => clearTimeout(t); }
  }, [zug, striche]);

  // Raum eröffnen, wenn neu
  const eroeffnet = useRef(false);
  useEffect(() => {
    if (!neu || eroeffnet.current || !uid || stand) return;
    eroeffnet.current = true;
    r.eroeffnen({ ...anfang(), thema: rundUmSilvester() ? "silvester" : "klassisch" });
  });

  const rest = useRestzeit(stand?.bis ?? null, r.jetzt);
  const silvester = stand?.thema === "silvester";
  const leute = stand?.spieler ?? [];
  const nameVon = (u: string | null) => leute.find((p) => p.uid === u)?.name ?? "Jemand";

  const oben = beamer
    ? <>Mitspielen: Montagsmaler → Raum <span className="breit text-[1.35em] tabular-nums">{raum}</span></>
    : <>Raum {raum}{stand && stand.runde > 0 && stand.phase !== "ende" && <> · Runde {stand.runde} von {stand.runden}</>}</>;

  const buehne = (
    <PartyBuehne beamer={beamer} winter={silvester && (!stand || ["warten", "ende"].includes(stand.phase))} oben={oben}>
      {!stand ? (
        <div className="m-auto text-center">
          <p className="breit text-[clamp(28px,6cqw,110px)]">Montagsmaler</p>
          <p className="mt-3 text-[max(15px,1.8cqw)] font-semibold">{r.ohneLeitung ? "In diesem Raum ist gerade niemand, der ihn leitet." : r.verbunden ? "Warte auf die Leitung des Raums …" : "Verbinde …"}</p>
          {r.ohneLeitung && !beamer && <Button className="mt-5" onClick={() => r.eroeffnen({ ...anfang(), thema: rundUmSilvester() ? "silvester" : "klassisch" })}>Raum selbst leiten</Button>}
        </div>
      ) : stand.phase === "warten" ? (
        <Warteraum stand={stand} raum={raum} beamer={beamer} />
      ) : stand.phase === "ende" ? (
        <Ende stand={stand} />
      ) : (
        <Runde stand={stand} uid={uid} beamer={beamer} zeichner={zeichner} rest={rest} nameVon={nameVon}
          striche={striche} bildV={bildV} neuZeichnen={neuZeichnen} schicke={r.schicke} x={r.x} />
      )}
    </PartyBuehne>
  );

  if (beamer) return buehne;
  return (
    <div>
      <RaumLeiste raum={raum} anwesend={r.anwesend} verbunden={r.verbunden} hostWeg={r.hostWeg} onUebernehmen={r.uebernehmen} onVerlassen={onVerlassen} />
      {buehne}
      {stand && r.host && <Leitung stand={stand} schicke={r.schicke} anzahl={mitspieler(r.anwesend).length} />}
      {stand && !r.host && stand.phase === "warten" && <p className="mt-4 text-muted">{nameVon(stand.host)} startet das Spiel, sobald alle da sind.</p>}
    </div>
  );
}

function Warteraum({ stand, raum, beamer }: { stand: MStand; raum: string; beamer: boolean }) {
  return (
    <div className="my-auto grid gap-[3cqw] @3xl:grid-cols-[1fr_auto] @3xl:items-end">
      <div>
        <p className="breit text-[clamp(30px,5cqw,120px)] leading-[.92]">Montagsmaler</p>
        <p className="mt-[1.5cqw] max-w-[60ch] text-[max(15px,1.9cqw)] font-semibold leading-snug">
          {beamer ? "Handy raus, Montagsmaler öffnen und mit dem Code beitreten." : "Gleich geht es los. Wer malt, sieht das Wort auf dem Handy. Alle anderen raten."}
        </p>
        <ul className="mt-[2.5cqw] flex flex-wrap gap-2">
          {stand.spieler.map((p) => <li key={p.uid} className="kante kante-s bg-white/10 px-3 py-1.5 text-[max(14px,1.5cqw)] font-semibold">{p.name}</li>)}
          {!stand.spieler.length && <li className="text-white/80">Noch niemand da.</li>}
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

function Rangliste({ stand, klein = false }: { stand: MStand; klein?: boolean }) {
  const liste = [...stand.spieler].sort((a, b) => b.punkte - a.punkte);
  const plus = (u: string) => stand.erraten.find((e) => e.uid === u)?.punkte ?? (u === stand.zeichner && stand.erraten.length ? stand.erraten.length * 25 : 0);
  return (
    <ol className={cn("grid gap-1", klein ? "text-sm" : "text-[max(14px,1.35cqw)]")}>
      {liste.map((p, i) => (
        <li key={`${p.uid}-${stand.erraten.some((e) => e.uid === p.uid)}`} className={cn("kante kante-s flex items-center gap-2 px-2.5 py-1.5", stand.erraten.some((e) => e.uid === p.uid) ? "ani-pop bg-[#0f5a2c]" : p.uid === stand.zeichner ? "brand" : "bg-white/10")}>
          <span className="w-5 text-right tabular-nums opacity-90">{i + 1}.</span>
          <span className="min-w-0 flex-1 truncate font-semibold">{p.name}{p.uid === stand.zeichner && stand.phase !== "ende" && " ✎"}</span>
          {stand.phase !== "ende" && plus(p.uid) > 0 && <span className="text-xs font-semibold tabular-nums">+{plus(p.uid)}</span>}
          <span className="breit tabular-nums"><ZaehlZahl wert={p.punkte} /></span>
        </li>
      ))}
    </ol>
  );
}

function Runde({ stand, uid, beamer, zeichner, rest, nameVon, striche, bildV, neuZeichnen, schicke, x }: {
  stand: MStand; uid: string | null; beamer: boolean; zeichner: boolean; rest: number | null; nameVon: (u: string | null) => string;
  striche: Map<string, Strich>; bildV: number; neuZeichnen: () => void; schicke: (a: MAktion) => void; x: (x: MExtra) => void;
}) {
  const speicher = `mm-wort-${stand.host}-${stand.zug}`;
  const [wort, setWort] = useState<string | null>(null);
  const [auswahl, setAuswahl] = useState<string[]>([]);
  const [offen, setOffen] = useState<number[]>([]);
  const [geraten, setGeraten] = useState<string | null>(null);

  // Eigenes Wort nach Neuladen wiederfinden, beim nächsten Zug vergessen
  useEffect(() => {
    const t = setTimeout(() => { try { setWort(sessionStorage.getItem(speicher)); } catch { setWort(null); } setOffen([]); setGeraten(null); }, 0);
    return () => clearTimeout(t);
  }, [speicher]);

  // Drei Wörter zur Auswahl
  useEffect(() => {
    if (!zeichner || stand.phase !== "waehlen") return;
    const t = setTimeout(() => {
      const alle = stand.kategorien.flatMap((k) => [...malListe(k)]), pool = alle.filter((w) => !stand.gewesen.includes(w));
      // leicht: kurze Wörter bevorzugen, schwer: lange
      const passt = (w: string) => (stand.stufe === "leicht" ? w.length <= 8 : stand.stufe === "schwer" ? w.length >= 7 : true);
      const auswahlPool = pool.filter(passt).length >= 3 ? pool.filter(passt) : pool.length >= 3 ? pool : alle;
      setAuswahl(mischen(auswahlPool).slice(0, 3));
    }, 0);
    return () => clearTimeout(t);
  }, [zeichner, stand.phase, stand.zug]); // eslint-disable-line react-hooks/exhaustive-deps

  const waehlen = useCallback(async (w: string) => {
    const salz = Math.random().toString(36).slice(2, 12);
    const hash = await pruefwert(salz, w);
    try { sessionStorage.setItem(speicher, w); } catch { /* egal */ }
    setWort(w);
    schicke({ a: "gewaehlt", salz, hash, hinweis: stand.stufe === "schwer" ? "" : luecken(w) });
  }, [schicke, speicher, stand.stufe]);

  // Wer zu lange überlegt, bekommt das erste Wort
  useEffect(() => {
    if (!zeichner || stand.phase !== "waehlen" || !auswahl.length) return;
    const t = setTimeout(() => void waehlen(auswahl[0]), 20000);
    return () => clearTimeout(t);
  }, [zeichner, stand.phase, auswahl, waehlen]);

  // Hinweise je nach Stufe: nach und nach einzelne Buchstaben (schwer: keine)
  useEffect(() => {
    if (!zeichner || stand.phase !== "malen" || !wort || rest === null) return;
    const anteil = rest / stand.dauer, stellen = [...wort].map((c, i) => (/[\p{L}\p{N}]/u.test(c) ? i : -1)).filter((i) => i >= 0);
    const soll = aufgedeckt(stand.stufe ?? "mittel", anteil, stellen.length);
    if (offen.length >= soll) return;
    const frei = stellen.filter((i) => !offen.includes(i));
    const neu = [...offen, frei[Math.floor(Math.random() * frei.length)]];
    const t = setTimeout(() => { setOffen(neu); schicke({ a: "hinweis", text: luecken(wort, neu) }); }, 0);
    return () => clearTimeout(t);
  }, [zeichner, stand.phase, stand.dauer, stand.stufe, wort, rest, offen, schicke]);

  // Auflösung: Wort für alle zeigen
  useEffect(() => {
    if (zeichner && stand.phase === "aufloesung" && !stand.wort && wort) schicke({ a: "wort", wort });
  }, [zeichner, stand.phase, stand.wort, wort, schicke]);

  const habErraten = !!uid && stand.erraten.some((e) => e.uid === uid);
  const kopf = stand.phase === "waehlen"
    ? (zeichner ? "Such dir ein Wort aus" : `${nameVon(stand.zeichner)} sucht ein Wort aus …`)
    : stand.phase === "aufloesung" ? `${nameVon(stand.zeichner)} hat gemalt`
    : zeichner ? `Mal: ${wort ?? "…"}` : `${nameVon(stand.zeichner)} malt`;

  return (
    <div className="grid min-h-0 flex-1 gap-[max(12px,2cqw)] @3xl:grid-cols-[minmax(0,1fr)_min(30%,340px)]">
      <div className="flex min-w-0 flex-col gap-[max(8px,1.2cqw)]">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
          <p className={cn("breit leading-none", beamer ? "text-[clamp(26px,4.2cqw,90px)]" : "text-[clamp(22px,4cqw,44px)]")}>{kopf}</p>
          {rest !== null && stand.phase !== "aufloesung" && (
            <p key={rest <= 10 ? rest : "x"} className={cn("breit tabular-nums leading-none", beamer ? "text-[clamp(30px,5cqw,110px)]" : "text-[clamp(26px,4.5cqw,48px)]", rest <= 10 && "ani-pop text-[#ff4d4f]")} aria-label={`${rest} Sekunden`}>{rest}</p>
          )}
        </div>
        {stand.phase === "malen" && stand.hinweis && !zeichner && (
          <p className={cn("breit tracking-[.12em] tabular-nums", beamer ? "text-[clamp(24px,3.6cqw,80px)]" : "text-[clamp(20px,3.4cqw,36px)]")} aria-label={`Hinweis: ${stand.hinweis.replace(/ /g, "")}`}>{stand.hinweis}</p>
        )}

        {stand.phase === "waehlen" && zeichner ? (
          <div className="grid gap-2 sm:grid-cols-3">
            {auswahl.map((w) => <button key={w} type="button" onClick={() => void waehlen(w)} className="kante breit bg-white/10 px-4 py-6 text-xl hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white">{w}</button>)}
            <p className="text-sm text-white/85 sm:col-span-3">Nach 20 Sekunden nimmt das Spiel das erste Wort.</p>
          </div>
        ) : (
          <div className="relative">
            <Tafel striche={striche} version={bildV} malen={zeichner && stand.phase === "malen"} zug={stand.zug} neuZeichnen={neuZeichnen} x={x} abzug={beamer ? 210 : zeichner ? 330 : 300} />
            {stand.phase === "aufloesung" && (
              <div className="absolute inset-0 grid place-items-center bg-black/70 p-4 text-center" style={{ animation: "ww-auf .6s ease-out both" }}>
                <div>
                  <p className="text-[max(14px,1.6cqw)] font-semibold">{stand.wort ? "Das Wort war" : "Das Wort kennt nur, wer gemalt hat"}</p>
                  {stand.wort && <p className="breit text-[clamp(34px,8cqw,170px)] leading-none">{stand.wort}</p>}
                  <p className="mt-3 text-[max(14px,1.5cqw)] font-semibold">{stand.erraten.length ? `Erraten: ${stand.erraten.map((e) => nameVon(e.uid)).join(", ")}` : "Niemand hat es erraten."}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {!beamer && stand.phase === "malen" && !zeichner && (
          habErraten
            ? <div className="relative"><Konfetti an menge={90} dauer={2200} /><p className="ani-pop kante kante-s bg-[#0f5a2c] px-4 py-3 font-semibold">Richtig{geraten ? `: ${geraten}` : ""}. Warte auf die anderen.</p></div>
            : <Raten stand={stand} uid={uid} schicke={schicke} onRichtig={setGeraten} />
        )}
        {zeichner && stand.phase === "malen" && (
          <ErratenVon stand={stand} schicke={schicke} />
        )}
      </div>

      <aside className="grid content-start gap-[max(10px,1.5cqw)]">
        <Rangliste stand={stand} klein={!beamer} />
        {stand.phase === "malen" && stand.tipps.length > 0 && (
          <div>
            <p className="mb-1 text-[max(13px,1.2cqw)] font-semibold">Daneben</p>
            <ul className="grid gap-0.5 text-[max(13px,1.2cqw)]">
              {stand.tipps.slice(beamer ? -8 : -5).map((t, i) => <li key={i} className="truncate"><span className="font-semibold">{t.name}:</span> {t.text}</li>)}
            </ul>
          </div>
        )}
      </aside>
    </div>
  );
}

function Raten({ stand, uid, schicke, onRichtig }: { stand: MStand; uid: string | null; schicke: (a: MAktion) => void; onRichtig: (w: string) => void }) {
  const [text, setText] = useState("");
  const [knapp, setKnapp] = useState<string | null>(null);
  return (
    <form className="flex gap-2" onSubmit={async (e) => {
      e.preventDefault();
      const t = text.trim();
      if (!t || !stand.pruef || !uid) return;
      setText("");
      if ((await pruefwert(stand.pruef.salz, t)) === stand.pruef.hash) { onRichtig(t); schicke({ a: "richtig", fuer: uid }); setKnapp(null); }
      else { schicke({ a: "tipp", text: t }); setKnapp(t); }
    }}>
      <input value={text} onChange={(e) => setText(e.target.value)} maxLength={40} autoComplete="off" enterKeyHint="send" aria-label="Dein Tipp"
        placeholder={knapp ? `„${knapp}“ war es nicht` : "Was wird gemalt?"}
        className="h-12 min-w-0 flex-1 border-b-2 border-white/40 bg-white/10 px-3 text-lg text-white outline-none placeholder:text-white/70 focus:border-white" />
      <Button className="h-12">Raten</Button>
    </form>
  );
}

/** Für die Runde ohne Handys: wer laut richtig ruft, bekommt hier seine Punkte. */
function ErratenVon({ stand, schicke }: { stand: MStand; schicke: (a: MAktion) => void }) {
  const andere = stand.spieler.filter((p) => p.uid !== stand.zeichner);
  const offen = andere.filter((p) => !stand.erraten.some((e) => e.uid === p.uid));
  if (!andere.length) {
    return (
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span>Du spielst alleine. Die Runde endet nach Ablauf der Zeit.</span>
        <button type="button" onClick={() => schicke({ a: "aufgeben" })} className="ml-auto font-semibold underline underline-offset-4">Runde jetzt beenden</button>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="font-semibold">Laut erraten von</span>
      {offen.map((p) => (
        <Bestaetigen key={p.uid} titel="Erraten" frage={`${p.name} hat das Wort richtig gerufen?`} aktion="Ja, Punkte geben" onBestaetigt={() => schicke({ a: "richtig", fuer: p.uid })}
          ausloeser={(auf) => <button type="button" onClick={auf} className="kante kante-s bg-white/10 px-3 py-1.5 font-semibold hover:bg-white/20">{p.name}</button>} />
      ))}
      <Bestaetigen titel="Aufgeben" frage="Die Runde endet sofort und alle sehen das Wort." aktion="Aufgeben" onBestaetigt={() => schicke({ a: "aufgeben" })}
        ausloeser={(auf) => <button type="button" onClick={auf} className="ml-auto underline underline-offset-4">Aufgeben</button>} />
      {!offen.length && <span>Alle haben es.</span>}
    </div>
  );
}

/** Tafel: schwarz, Striche in kräftigen Farben. Wer malt, malt mit Finger oder Maus; die Striche gehen alle 80 ms raus. */
function Tafel({ striche, version, malen, zug, neuZeichnen, x, abzug }: {
  striche: Map<string, Strich>; version: number; malen: boolean; zug: number; neuZeichnen: () => void; x: (x: MExtra) => void; abzug: number;
}) {
  const huelle = useRef<HTMLDivElement>(null);
  const leinwand = useRef<HTMLCanvasElement>(null);
  const [farbe, setFarbe] = useState(0);
  const [breite, setBreite] = useState(1);
  const aktiv = useRef<string | null>(null);
  const offen = useRef(new Map<string, number>());
  const meine = useRef<string[]>([]);

  const zeichnen = useCallback(() => {
    const c = leinwand.current;
    if (!c) return;
    const g = c.getContext("2d")!, k = c.width / B;
    g.clearRect(0, 0, c.width, c.height);
    g.lineCap = "round"; g.lineJoin = "round";
    for (const s of striche.values()) {
      const p = s.p;
      if (p.length < 2) continue;
      g.strokeStyle = g.fillStyle = FARBEN[s.f] ?? "#fff";
      g.lineWidth = BREITEN[s.b] * k;
      if (p.length === 2) { g.beginPath(); g.arc(p[0] * k, p[1] * k, (BREITEN[s.b] * k) / 2, 0, Math.PI * 2); g.fill(); continue; }
      g.beginPath(); g.moveTo(p[0] * k, p[1] * k);
      for (let i = 2; i < p.length - 2; i += 2) { const mx = (p[i] + p[i + 2]) / 2, my = (p[i + 1] + p[i + 3]) / 2; g.quadraticCurveTo(p[i] * k, p[i + 1] * k, mx * k, my * k); }
      g.lineTo(p[p.length - 2] * k, p[p.length - 1] * k);
      g.stroke();
    }
  }, [striche]);

  useEffect(() => {
    const c = leinwand.current, h = huelle.current;
    if (!c || !h) return;
    const groesse = () => { const w = h.clientWidth; c.width = Math.round(w * devicePixelRatio); c.height = Math.round(w * 0.75 * devicePixelRatio); zeichnen(); };
    groesse();
    const ro = new ResizeObserver(groesse); ro.observe(h);
    return () => ro.disconnect();
  }, [zeichnen]);
  useEffect(() => { const f = requestAnimationFrame(zeichnen); return () => cancelAnimationFrame(f); }, [version, zeichnen]);
  useEffect(() => { meine.current = []; }, [zug]);

  // Neue Punkte gesammelt verschicken
  useEffect(() => {
    if (!malen) return;
    const i = setInterval(() => {
      for (const [id, ab] of offen.current) {
        const s = striche.get(id);
        if (!s || s.p.length <= ab) { if (!s || aktiv.current !== id) offen.current.delete(id); continue; }
        x({ x: "teil", z: zug, id, f: s.f, b: s.b, p: s.p.slice(ab) });
        offen.current.set(id, s.p.length);
        if (aktiv.current !== id) offen.current.delete(id);
      }
    }, 80);
    return () => clearInterval(i);
  }, [malen, striche, x, zug]);

  const punkt = (e: { clientX: number; clientY: number }) => {
    const r = leinwand.current!.getBoundingClientRect();
    return [Math.round(((e.clientX - r.left) / r.width) * B), Math.round(((e.clientY - r.top) / r.height) * H)];
  };

  return (
    <div>
      <div ref={huelle} className="relative mx-auto w-full border border-white/25 bg-black" style={{ maxWidth: `max(280px, calc((100svh - ${abzug}px) * 4 / 3))` }}>
        <canvas ref={leinwand} role="img" aria-label={malen ? "Tafel zum Malen" : "Tafel"} className={cn("block aspect-[4/3] w-full", malen && "cursor-crosshair touch-none")}
          onPointerDown={malen ? (e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            const id = Math.random().toString(36).slice(2, 9);
            striche.set(id, { id, f: farbe, b: breite, p: punkt(e) });
            aktiv.current = id; offen.current.set(id, 0); meine.current.push(id);
            neuZeichnen();
          } : undefined}
          onPointerMove={malen ? (e) => {
            const s = aktiv.current ? striche.get(aktiv.current) : null;
            if (!s) return;
            if (e.pointerType === "mouse" && e.buttons === 0) { aktiv.current = null; return; }
            for (const ev of e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent]) {
              const [px, py] = punkt(ev), lx = s.p[s.p.length - 2], ly = s.p[s.p.length - 1];
              if (Math.abs(px - lx) + Math.abs(py - ly) >= 3) s.p.push(px, py);
            }
            neuZeichnen();
          } : undefined}
          onPointerUp={malen ? () => { aktiv.current = null; } : undefined}
          onPointerCancel={malen ? () => { aktiv.current = null; } : undefined} />
      </div>
      {malen && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <div role="radiogroup" aria-label="Farbe" className="flex flex-wrap gap-1.5">
            {FARBEN.map((f, i) => (
              <button key={f} type="button" role="radio" aria-checked={farbe === i} aria-label={i === FARBEN.length - 1 ? "Radierer" : `Farbe ${i + 1}`} onClick={() => setFarbe(i)}
                className={cn("grid size-9 place-items-center border-2", farbe === i ? "border-white" : "border-white/25")} style={{ background: f }}>
                {i === FARBEN.length - 1 && <span aria-hidden className="text-xs font-bold">⌫</span>}
              </button>
            ))}
          </div>
          <div role="radiogroup" aria-label="Strichstärke" className="flex gap-1.5">
            {BREITEN.map((b, i) => (
              <button key={b} type="button" role="radio" aria-checked={breite === i} aria-label={["dünn", "mittel", "dick"][i]} onClick={() => setBreite(i)}
                className={cn("grid size-9 place-items-center border-2", breite === i ? "border-white bg-white/15" : "border-white/25")}>
                <span className="block rounded-full bg-white" style={{ width: 4 + i * 6, height: 4 + i * 6 }} />
              </button>
            ))}
          </div>
          <button type="button" className="kante kante-s h-9 bg-white/10 px-3 text-sm font-semibold hover:bg-white/20" onClick={() => {
            const id = meine.current.pop();
            if (!id) return;
            striche.delete(id); offen.current.delete(id); neuZeichnen(); x({ x: "zurueck", z: zug, id });
          }}>Rückgängig</button>
          <button type="button" className="kante kante-s h-9 bg-white/10 px-3 text-sm font-semibold hover:bg-white/20" onClick={() => {
            striche.clear(); offen.current.clear(); meine.current = []; neuZeichnen(); x({ x: "leeren", z: zug });
          }}>Alles weg</button>
        </div>
      )}
    </div>
  );
}

function Ende({ stand }: { stand: MStand }) {
  const liste = [...stand.spieler].sort((a, b) => b.punkte - a.punkte);
  return (
    <div className="my-auto grid gap-[2cqw] @3xl:grid-cols-[1fr_minmax(0,40%)] @3xl:items-center">
      <Konfetti an />
      <div>
        <p className="text-[max(15px,1.8cqw)] font-semibold">Gewonnen hat</p>
        <p className="ani-pop breit origin-left text-[clamp(40px,9cqw,190px)] leading-[.9]">{liste[0]?.name ?? "niemand"}</p>
        <p className="mt-2 text-[max(15px,1.8cqw)] font-semibold tabular-nums">{liste[0]?.punkte ?? 0} Punkte</p>
      </div>
      <Rangliste stand={stand} />
    </div>
  );
}

/** Einstellungen und Knöpfe für die Person, die den Raum leitet. */
function Leitung({ stand, schicke, anzahl }: { stand: MStand; schicke: (a: MAktion) => void; anzahl: number }) {
  const kats = malKategorien();
  if (stand.phase !== "warten") {
    return (
      <div className="kante mt-4 flex flex-wrap items-center gap-3 bg-card p-4">
        <p className="mr-auto text-sm text-muted">Du leitest den Raum. Das Spiel läuft von selbst weiter.</p>
        {stand.phase === "ende"
          ? <><Button size="sm" onClick={() => schicke({ a: "start" })}>Noch eine Runde</Button><Button size="sm" variant="outline" onClick={() => schicke({ a: "neu" })}>Zurück zum Warteraum</Button></>
          : <>
              <Button size="sm" variant="outline" onClick={() => schicke({ a: "weiter" })}>Weiter zum nächsten Zug</Button>
              <Bestaetigen titel="Spiel beenden" frage="Punkte werden gelöscht, alle landen wieder im Warteraum." aktion="Beenden" onBestaetigt={() => schicke({ a: "neu" })}
                ausloeser={(auf) => <Button size="sm" variant="outline" onClick={auf}>Spiel beenden</Button>} />
            </>}
      </div>
    );
  }
  return (
    <div className="kante mt-4 grid gap-5 bg-card p-5 md:grid-cols-2">
      <div className="grid content-start gap-4">
        <h2 className="breit text-xl">Einstellungen</h2>
        <label className="grid gap-1 text-sm font-semibold">Runden (jede Person malt einmal pro Runde)
          <select value={stand.runden} onChange={(e) => schicke({ a: "einstellen", runden: Number(e.target.value) })} className="h-10 border-b-2 border-border bg-foreground/[.04] px-2">
            {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-semibold">Zeit zum Malen
          <select value={stand.dauer} onChange={(e) => schicke({ a: "einstellen", dauer: Number(e.target.value) })} className="h-10 border-b-2 border-border bg-foreground/[.04] px-2">
            {[60, 80, 100, 120].map((n) => <option key={n} value={n}>{n} Sekunden</option>)}
          </select>
        </label>
        <StufeWahl wert={stand.stufe ?? "mittel"} setzen={(stufe) => schicke({ a: "einstellen", stufe })}
          text={{ leicht: "Kurze Wörter, Lücken von Anfang an und nach und nach drei Buchstaben.", mittel: "Lücken von Anfang an, nach der Hälfte der Zeit ein Buchstabe, später ein zweiter.", schwer: "Lange Wörter und gar kein Hinweis, nur das Bild zählt." }[stand.stufe ?? "mittel"]} />
        <div role="radiogroup" aria-label="Aussehen" className="flex gap-2">
          {(["silvester", "klassisch"] as const).map((t) => (
            <button key={t} type="button" role="radio" aria-checked={stand.thema === t} onClick={() => schicke({ a: "einstellen", thema: t })}
              className={cn("kante kante-s px-3 py-2 text-sm font-semibold", stand.thema === t ? "bg-foreground text-background" : "bg-foreground/[.06]")}>{t === "silvester" ? "Silvester" : "Klassisch"}</button>
          ))}
        </div>
      </div>
      <div className="grid content-start gap-3">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Wörter aus</legend>
          <div className="grid gap-1.5">
            {kats.map((k) => (
              <label key={k} className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="size-4 accent-[#d40000]" checked={stand.kategorien.includes(k)}
                  onChange={(e) => schicke({ a: "einstellen", kategorien: e.target.checked ? [...stand.kategorien, k] : stand.kategorien.filter((x) => x !== k) })} />
                {malName(k)} <span className="text-muted tabular-nums">({malListe(k).length})</span>
              </label>
            ))}
          </div>
        </fieldset>
        <Button className="mt-2" disabled={anzahl < 1} onClick={() => schicke({ a: "start" })}>{anzahl === 1 ? "Alleine ausprobieren" : `Spiel starten mit ${anzahl}`}</Button>
        {anzahl === 1 && <p className="text-sm text-muted">Du malst jede Runde selbst. Öffne „Beamer öffnen“ in einem zweiten Fenster oder auf einem zweiten Gerät, dann siehst du, wie die Tafel bei den anderen ankommt.</p>}
      </div>
    </div>
  );
}
