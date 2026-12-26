"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bestaetigen } from "@/components/ui/bestaetigen";
import { Button } from "@/components/ui/button";
import { mitspieler, rundUmSilvester } from "@/lib/party-kanal";
import { zufall, type RatKategorie } from "@/lib/partywoerter";
import { ratKategorien, ratListe, ratName } from "@/lib/extra-woerter";
import { StufeWahl } from "@/components/stufe-wahl";
import { Konfetti } from "@/components/effekte";
import { db } from "@/lib/supabase";
import { anfang, wAktion, wTakt, zielVon, type WAktion, type WExtra, type WStand, type Zettel } from "@/lib/wer-bin-ich";
import { cn } from "@/lib/utils";
import { PartyBuehne, RaumLeiste, RaumWahl, useRaumAusAdresse, useRestzeit, useSpielraum } from "./spielraum";

/** /wer-bin-ich: Raum wählen, mitspielen oder (?beamer=<raum>) für alle zeigen, wer dran ist. */
export function WerBinIchSeite() {
  const { zustand, wechseln } = useRaumAusAdresse("werbinich");
  const [neu, setNeu] = useState(false);
  if (!zustand) return <p className="mx-auto max-w-6xl px-4 py-12 text-muted">Lädt …</p>;
  if (zustand.beamer && zustand.raum) return <WSpiel raum={zustand.raum} beamer neu={false} onVerlassen={() => wechseln(null)} />;
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 md:px-8">
      <h1 className="breit text-[clamp(36px,6vw,64px)] leading-none">Wer bin ich?</h1>
      <p className="mt-3 mb-8 max-w-prose text-muted">Jeder bekommt einen Begriff, den alle anderen auf ihrem Handy sehen, nur man selbst nicht. Mit Ja-Nein-Fragen findest du heraus, wer oder was du bist. Den eigenen Zettel gibt die Datenbank erst heraus, wenn er erraten ist.</p>
      {zustand.raum
        ? <WSpiel raum={zustand.raum} beamer={false} neu={neu} onVerlassen={() => { setNeu(false); wechseln(null); }} />
        : <RaumWahl spiel="werbinich" onRaum={(r, n) => { setNeu(n); wechseln(r); }} />}
    </div>
  );
}

function WSpiel({ raum, beamer, neu, onVerlassen }: { raum: string; beamer: boolean; neu: boolean; onVerlassen: () => void }) {
  const [zettel, setZettel] = useState<Zettel[]>([]);
  const daRef = useRef<string[]>([]);
  const ladenRef = useRef<() => void>(() => {});
  const r = useSpielraum<WStand, WAktion, WExtra>({
    spiel: "werbinich", raum, rolle: beamer ? "beamer" : "spieler",
    aktion: (s, a, von, _name, jetzt) => wAktion(s, a, von, jetzt, daRef.current),
    takt: wTakt,
    extra: () => ladenRef.current(),
  });
  const { stand, uid, host, schicke } = r;
  useEffect(() => { daRef.current = mitspieler(r.anwesend).map((p) => p.uid); });

  const eroeffnet = useRef(false);
  useEffect(() => {
    if (!neu || eroeffnet.current || !uid || stand) return;
    eroeffnet.current = true;
    r.eroeffnen({ ...anfang(), thema: rundUmSilvester() ? "silvester" : "klassisch" });
  });

  // Zettel laden; die Leitung trägt daraus ein, wer fertig ist und wer erraten wurde
  const phase = stand?.phase, spielNr = stand?.spiel;
  const laden = useCallback(async () => {
    if (!phase || phase === "warten") return;
    const { data } = await db.rpc("wbi_laden", { raum });
    const z = (data as { ok: boolean; zettel?: Zettel[] } | null)?.zettel;
    if (!z) return;
    setZettel(z);
    if (host) schicke({ a: "db", fertig: z.map((x) => x.fuer), erraten: z.filter((x) => x.erraten).map((x) => x.fuer) });
  }, [phase, raum, host, schicke]);
  useEffect(() => { ladenRef.current = () => void laden(); });
  useEffect(() => {
    if (!phase || phase === "warten") { const t = setTimeout(() => setZettel([]), 0); return () => clearTimeout(t); }
    const t = setTimeout(() => void laden(), 0), i = setInterval(() => void laden(), 3000);
    return () => { clearTimeout(t); clearInterval(i); };
  }, [phase, spielNr, laden]);
  const ping = () => { r.x({ x: "ping" }); void laden(); };

  // Am Ende alles aufdecken
  useEffect(() => {
    if (!host || phase !== "ende") return;
    const offen = zettel.filter((z) => !z.erraten);
    if (offen.length) void Promise.all(offen.map((z) => db.rpc("wbi_erraten", { raum, fuer: z.fuer }))).then(ping);
  }, [host, phase, zettel]); // eslint-disable-line react-hooks/exhaustive-deps

  const rest = useRestzeit(stand?.bis ?? null, r.jetzt);
  const nameVon = (u: string | null) => stand?.spieler.find((p) => p.uid === u)?.name ?? "Jemand";
  const oben = beamer
    ? <>Mitspielen: Wer bin ich → Raum <span className="breit text-[1.35em] tabular-nums">{raum}</span></>
    : <>Raum {raum}</>;

  const buehne = (
    <PartyBuehne beamer={beamer} winter={stand?.thema === "silvester" && (stand.phase === "warten" || stand.phase === "zettel" || stand.phase === "ende")} oben={oben}>
      {!stand ? (
        <div className="m-auto text-center">
          <p className="breit text-[clamp(28px,6cqw,110px)]">Wer bin ich?</p>
          <p className="mt-3 text-[max(15px,1.8cqw)] font-semibold">{r.ohneLeitung ? "In diesem Raum ist gerade niemand, der ihn leitet." : r.verbunden ? "Warte auf die Leitung des Raums …" : "Verbinde …"}</p>
          {r.ohneLeitung && !beamer && <Button className="mt-5" onClick={() => r.eroeffnen({ ...anfang(), thema: rundUmSilvester() ? "silvester" : "klassisch" })}>Raum selbst leiten</Button>}
        </div>
      ) : stand.phase === "warten" ? (
        <Warteraum stand={stand} raum={raum} beamer={beamer} />
      ) : stand.phase === "zettel" ? (
        <ZettelPhase stand={stand} uid={beamer ? null : uid} raum={raum} zettel={zettel} beamer={beamer} onGeschrieben={ping} />
      ) : (
        <Spielfeld stand={stand} uid={beamer ? null : uid} raum={raum} zettel={zettel} beamer={beamer} rest={rest} host={host} nameVon={nameVon} schicke={schicke} onGeaendert={ping} />
      )}
    </PartyBuehne>
  );
  if (beamer) return buehne;
  return (
    <div>
      <RaumLeiste raum={raum} anwesend={r.anwesend} verbunden={r.verbunden} hostWeg={r.hostWeg} onUebernehmen={r.uebernehmen} onVerlassen={onVerlassen} />
      {buehne}
      {stand && host && <Leitung stand={stand} raum={raum} schicke={schicke} anzahl={mitspieler(r.anwesend).length} />}
      {stand && !host && stand.phase === "warten" && <p className="mt-4 text-muted">{nameVon(stand.host)} startet das Spiel, sobald alle da sind.</p>}
      {stand && uid && stand.phase === "spielen" && stand.spieler.some((p) => p.uid === uid) && <Notizen schluessel={`wbi-notiz-${stand.host}-${stand.spiel}`} />}
    </div>
  );
}

function Warteraum({ stand, raum, beamer }: { stand: WStand; raum: string; beamer: boolean }) {
  return (
    <div className="my-auto grid gap-[3cqw] @3xl:grid-cols-[1fr_auto] @3xl:items-end">
      <div>
        <p className="breit text-[clamp(32px,7cqw,150px)] leading-[.92]">Wer bin ich?</p>
        <p className="mt-[1.5cqw] max-w-[60ch] text-[max(15px,1.9cqw)] font-semibold leading-snug">
          {beamer ? "Handy raus, Wer bin ich öffnen und mit dem Code beitreten." : "Gleich schreibt jeder einen Zettel für die Person nach sich. Danach seht ihr die Begriffe der anderen, nur den eigenen nicht."}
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

function ZettelPhase({ stand, uid, raum, zettel, beamer, onGeschrieben }: { stand: WStand; uid: string | null; raum: string; zettel: Zettel[]; beamer: boolean; onGeschrieben: () => void }) {
  const ziel = zielVon(stand, uid);
  const mein = zettel.find((z) => ziel && z.fuer === ziel.uid && z.von === uid);
  const [text, setText] = useState("");
  const [aendern, setAendern] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const fertig = stand.fertig.length, alle = stand.spieler.length;
  const alleine = alle === 1 && stand.spieler[0].uid === uid && !stand.fertig.length;
  const vorschlag = () => setText(zufall(ratListe(stand.kategorie, stand.stufe).filter((w) => w !== text)));
  return (
    <div className="my-auto grid gap-[2.5cqw] @3xl:grid-cols-[1fr_minmax(0,38%)] @3xl:items-center">
      <div>
        <p className={cn("breit leading-[.95]", beamer ? "text-[clamp(30px,6cqw,130px)]" : "text-[clamp(26px,5cqw,52px)]")}>Zettel schreiben</p>
        {!beamer && alleine ? (
          <div className="mt-4 grid max-w-xl gap-3">
            <p className="text-lg font-semibold">Du spielst alleine. Die Seite zieht einen geheimen Zettel für dich aus „{ratName(stand.kategorie)}“.</p>
            {fehler && <p role="alert" className="font-semibold text-[#ff8a8a]">{fehler}</p>}
            <Button className="justify-self-start" onClick={async () => {
              const res = (await db.rpc("wbi_zufall", { raum, fuer: uid!, auswahl: [...ratListe(stand.kategorie, stand.stufe)] })).data as { ok: boolean; fehler?: string } | null;
              if (res?.ok) { setFehler(null); onGeschrieben(); } else setFehler(res?.fehler ?? "Ziehen hat nicht geklappt");
            }}>Zettel ziehen</Button>
          </div>
        ) : beamer || !ziel ? (
          <p className="mt-3 text-[max(15px,1.9cqw)] font-semibold">{!beamer && !ziel ? "Diese Runde läuft schon. Bei der nächsten bist du dabei." : "Jeder schreibt am Handy einen Begriff für die Person nach sich."}</p>
        ) : mein && !aendern ? (
          <div className="mt-4">
            <p className="text-lg font-semibold">Dein Zettel für {ziel.name}:</p>
            <p className="breit mt-1 text-[clamp(26px,5cqw,48px)]">{mein.begriff}</p>
            <button type="button" className="mt-2 text-sm font-semibold underline underline-offset-4" onClick={() => { setText(mein.begriff ?? ""); setAendern(true); }}>Ändern</button>
          </div>
        ) : (
          <form className="mt-4 grid max-w-xl gap-3" onSubmit={async (e) => {
            e.preventDefault();
            const b = text.trim();
            if (!b || !uid) return;
            const res = (await db.rpc("wbi_schreiben", { raum, fuer: ziel.uid, begriff: b })).data as { ok: boolean; fehler?: string } | null;
            if (res?.ok) { setAendern(false); setFehler(null); onGeschrieben(); } else setFehler(res?.fehler ?? "Speichern hat nicht geklappt");
          }}>
            <label className="text-lg font-semibold" htmlFor="wbi-begriff">Wer oder was ist {ziel.name}?</label>
            <input id="wbi-begriff" value={text} onChange={(e) => setText(e.target.value)} maxLength={80} autoComplete="off" placeholder="Begriff, Figur, Person …"
              className="h-12 border-b-2 border-white/40 bg-white/10 px-3 text-lg text-white outline-none placeholder:text-white/70 focus:border-white" />
            <div className="flex flex-wrap gap-2">
              <Button disabled={!text.trim()}>Zettel abgeben</Button>
              <button type="button" onClick={vorschlag} className="kante kante-s h-11 bg-white/10 px-4 font-semibold hover:bg-white/20">Zufälliger Vorschlag</button>
            </div>
            <p className="text-sm text-white/85">{ziel.name} sieht den Zettel erst, wenn er oder sie ihn erraten hat.</p>
            {fehler && <p role="alert" className="font-semibold text-[#ff8a8a]">{fehler}</p>}
          </form>
        )}
      </div>
      <div>
        <p className="text-[max(14px,1.5cqw)] font-semibold tabular-nums">{fertig} von {alle} Zetteln fertig</p>
        <ul className="mt-2 grid gap-1">
          {stand.spieler.map((p) => {
            const schreiber = stand.spieler[(stand.spieler.findIndex((x) => x.uid === p.uid) + alle - 1) % alle];
            const ok = stand.fertig.includes(p.uid);
            return (
              <li key={p.uid} className={cn("kante kante-s flex justify-between gap-3 px-3 py-1.5 text-[max(14px,1.35cqw)]", ok ? "bg-[#0f5a2c]" : "bg-white/10")}>
                <span className="font-semibold">{alle === 1 ? "Zufall" : schreiber.name} → {p.name}</span><span>{ok ? "fertig" : "schreibt …"}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function Spielfeld({ stand, uid, raum, zettel, beamer, rest, host, nameVon, schicke, onGeaendert }: {
  stand: WStand; uid: string | null; raum: string; zettel: Zettel[]; beamer: boolean; rest: number | null; host: boolean;
  nameVon: (u: string | null) => string; schicke: (a: WAktion) => void; onGeaendert: () => void;
}) {
  const ende = stand.phase === "ende";
  const ichDran = !!uid && stand.dran === uid;
  const dabei = !!uid && stand.spieler.some((p) => p.uid === uid);
  const markieren = async (fuer: string, wert = true) => { await db.rpc("wbi_erraten", { raum, fuer, wert }); onGeaendert(); };
  const platz = (u: string) => stand.erraten.indexOf(u) + 1;

  return (
    <div className="flex flex-1 flex-col gap-[max(12px,2cqw)]">
      {ende ? (
        <div>
          <Konfetti an />
          <p className="text-[max(15px,1.8cqw)] font-semibold">Alle Zettel sind aufgedeckt</p>
          <p className="breit text-[clamp(34px,7cqw,150px)] leading-[.92]" style={{ animation: "ww-auf .9s ease-out both" }}>{stand.erraten[0] ? `${nameVon(stand.erraten[0])} war am schnellsten` : "Fertig"}</p>
        </div>
      ) : (
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2" key={stand.dran}>
          <div style={{ animation: "ww-auf .6s ease-out both" }}>
            <p className="text-[max(14px,1.6cqw)] font-semibold">{ichDran ? "Du bist dran" : "Dran ist"}</p>
            <p className={cn("breit leading-[.92]", beamer ? "text-[clamp(40px,9cqw,200px)]" : "text-[clamp(32px,7cqw,72px)]")}>{ichDran ? "Frag los" : nameVon(stand.dran)}</p>
            <p className="mt-2 max-w-[60ch] text-[max(14px,1.6cqw)] font-semibold leading-snug">
              {ichDran ? "Stell eine Frage über dich, die man mit Ja oder Nein beantworten kann. Bei Ja fragst du weiter, bei Nein ist die nächste Person dran." : "Nur Ja oder Nein antworten. Bei Nein ist die nächste Person dran."}
            </p>
          </div>
          <div className="flex items-center gap-4">
            {rest !== null && <p key={rest <= 5 ? rest : "x"} className={cn("breit tabular-nums leading-none", beamer ? "text-[clamp(30px,5cqw,110px)]" : "text-4xl", rest <= 5 && "ani-pop text-[#ff4d4f]")}>{rest}</p>}
            {!beamer && (ichDran || host) && <Button onClick={() => schicke({ a: "weiter" })}>{ichDran ? "Nein, nächste Person" : "Nächste Person"}</Button>}
          </div>
        </div>
      )}

      <ul className={cn("grid gap-2", beamer ? "grid-cols-[repeat(auto-fill,minmax(max(200px,18cqw),1fr))]" : "grid-cols-[repeat(auto-fill,minmax(160px,1fr))]")}>
        {stand.spieler.map((p) => {
          const z = zettel.find((x) => x.fuer === p.uid);
          const erraten = stand.erraten.includes(p.uid) || !!z?.erraten;
          const ich = p.uid === uid;
          // Am Beamer nur erratene Begriffe, sonst würde jeder seinen eigenen sehen
          const begriff = beamer ? (erraten ? z?.begriff : null) : z?.begriff;
          return (
            <li key={`${p.uid}-${erraten}`} className={cn("kante relative flex flex-col gap-1 p-3", p.uid === stand.dran ? "brand" : erraten ? "ani-pop bg-[#0f5a2c]" : "bg-white/10")}>
              {erraten && ich && !ende && <Konfetti an menge={80} dauer={2200} />}
              <span className="flex items-center justify-between gap-2 text-sm font-semibold">
                <span className="truncate">{p.name}{ich && " (du)"}</span>
                {erraten && <span className="tabular-nums">{platz(p.uid) ? `${platz(p.uid)}. ✓` : "✓"}</span>}
              </span>
              <span lang="de" className={cn("breit min-h-[1.2em] leading-tight hyphens-auto break-words", beamer ? "text-[max(20px,2.2cqw)]" : "text-xl")}>
                {begriff ?? (ich || beamer ? "?" : "…")}
              </span>
              {!beamer && dabei && !ende && !erraten && (ich ? (
                <Bestaetigen titel="Aufgeben" frage="Dann siehst du deinen Begriff und bist raus." aktion="Aufgeben" onBestaetigt={() => void markieren(p.uid)}
                  ausloeser={(auf) => <button type="button" onClick={auf} className="mt-auto self-start text-sm font-semibold underline underline-offset-4">Aufgeben</button>} />
              ) : z?.begriff ? (
                <Bestaetigen titel="Erraten" frage={`Hat ${p.name} „${z.begriff}“ erraten?`} aktion="Ja, erraten" onBestaetigt={() => void markieren(p.uid)}
                  ausloeser={(auf) => <button type="button" onClick={auf} className="mt-auto self-start text-sm font-semibold underline underline-offset-4">Erraten</button>} />
              ) : null)}
              {!beamer && host && !ende && erraten && !ich && (
                <button type="button" onClick={() => void markieren(p.uid, false)} className="mt-auto self-start text-xs underline underline-offset-4">Doch nicht erraten</button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Notizen({ schluessel }: { schluessel: string }) {
  const [text, setText] = useState("");
  useEffect(() => { const t = setTimeout(() => { try { setText(localStorage.getItem(schluessel) ?? ""); } catch { /* egal */ } }, 0); return () => clearTimeout(t); }, [schluessel]);
  return (
    <label className="kante mt-4 grid gap-2 bg-card p-4 text-sm font-semibold">
      Was ich über mich weiß (nur auf diesem Gerät)
      <textarea value={text} rows={3} onChange={(e) => { setText(e.target.value); try { localStorage.setItem(schluessel, e.target.value); } catch { /* egal */ } }}
        placeholder="männlich, kein Mensch, kommt aus einem Film …" className="border-b-2 border-border bg-foreground/[.04] p-2 font-normal outline-none focus:border-primary" />
    </label>
  );
}

function Leitung({ stand, raum, schicke, anzahl }: { stand: WStand; raum: string; schicke: (a: WAktion) => void; anzahl: number }) {
  const [laeuft, setLaeuft] = useState(false);
  const starten = async () => { setLaeuft(true); await db.rpc("wbi_zuruecksetzen", { raum }); schicke({ a: "start" }); setLaeuft(false); };
  if (stand.phase !== "warten") {
    return (
      <div className="kante mt-4 flex flex-wrap items-center gap-3 bg-card p-4">
        <p className="mr-auto text-sm text-muted">Du leitest den Raum. Ist ein Handy gesperrt, kannst du mit „Nächste Person“ weitergeben.</p>
        {stand.phase === "ende"
          ? <><Button size="sm" disabled={laeuft} onClick={() => void starten()}>Neue Runde, neue Zettel</Button><Button size="sm" variant="outline" onClick={() => schicke({ a: "neu" })}>Zurück zum Warteraum</Button></>
          : <Bestaetigen titel="Spiel beenden" frage="Alle landen wieder im Warteraum. Die Zettel werden beim nächsten Start gelöscht." aktion="Beenden" onBestaetigt={() => schicke({ a: "neu" })}
              ausloeser={(auf) => <Button size="sm" variant="outline" onClick={auf}>Spiel beenden</Button>} />}
      </div>
    );
  }
  return (
    <div className="kante mt-4 grid gap-5 bg-card p-5 md:grid-cols-2">
      <div className="grid content-start gap-4">
        <h2 className="breit text-xl">Einstellungen</h2>
        <label className="grid gap-1 text-sm font-semibold">Vorschläge für die Zettel
          <select value={stand.kategorie} onChange={(e) => schicke({ a: "einstellen", kategorie: e.target.value as RatKategorie })} className="h-10 border-b-2 border-border bg-foreground/[.04] px-2">
            {ratKategorien().map((k) => <option key={k} value={k}>{ratName(k)}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-semibold">Zeit pro Zug
          <select value={stand.zeit} onChange={(e) => schicke({ a: "einstellen", zeit: Number(e.target.value) })} className="h-10 border-b-2 border-border bg-foreground/[.04] px-2">
            <option value={0}>ohne Zeit</option>
            {[30, 45, 60, 90].map((n) => <option key={n} value={n}>{n} Sekunden</option>)}
          </select>
        </label>
        <StufeWahl wert={stand.stufe ?? "mittel"} setzen={(stufe) => schicke({ a: "einstellen", stufe })}
          text={{ leicht: "Vorschläge und gezogene Zettel, die jeder kennt.", mittel: "Die ganze Liste, bekannt bis knifflig.", schwer: "Eigene, kniffligere Begriffe." }[stand.stufe ?? "mittel"]} />
      </div>
      <div className="grid content-start gap-3">
        <div role="radiogroup" aria-label="Aussehen" className="flex gap-2">
          {(["silvester", "klassisch"] as const).map((t) => (
            <button key={t} type="button" role="radio" aria-checked={stand.thema === t} onClick={() => schicke({ a: "einstellen", thema: t })}
              className={cn("kante kante-s px-3 py-2 text-sm font-semibold", stand.thema === t ? "bg-foreground text-background" : "bg-foreground/[.06]")}>{t === "silvester" ? "Silvester" : "Klassisch"}</button>
          ))}
        </div>
        <p className="text-sm text-muted">Die Reihenfolge wird beim Start gemischt. Jeder schreibt den Zettel für die Person nach sich, eigene Ideen oder ein Vorschlag aus der Liste.</p>
        <Button disabled={anzahl < 1 || laeuft} onClick={() => void starten()}>{anzahl === 1 ? "Alleine ausprobieren" : `Spiel starten mit ${anzahl}`}</Button>
        {anzahl === 1 && <p className="text-sm text-muted">Alleine zieht die Seite einen geheimen Zettel für dich. Es fehlt dann zwar jemand, der mit Ja oder Nein antwortet, aber den Ablauf und den Beamer kannst du so testen.</p>}
      </div>
    </div>
  );
}
