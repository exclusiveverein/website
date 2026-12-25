"use client";
import { useEffect, useRef, useState } from "react";
import { Bestaetigen } from "@/components/ui/bestaetigen";
import { Button } from "@/components/ui/button";
import { mitspieler, rundUmSilvester } from "@/lib/party-kanal";
import { STANDARD } from "@/lib/slf-woerter";
import { anfang, hatListe, istBot, sAktion, sTakt, STOPP_MS, wertung, type Bewertung, type SAktion, type SKat, type SStand } from "@/lib/stadt-land-fluss";
import { cn } from "@/lib/utils";
import { StufeWahl } from "@/components/stufe-wahl";
import { Konfetti } from "@/components/effekte";
import { useBewegung } from "@/lib/bewegung";
import { PartyBuehne, RaumLeiste, RaumWahl, useRaumAusAdresse, useRestzeit, useSpielraum } from "./spielraum";

/** /stadt-land-fluss: Raum wählen, mitspielen oder (?beamer=<raum>) für alle zeigen. */
export function StadtLandFlussSeite() {
  const { zustand, wechseln } = useRaumAusAdresse("slf");
  const [neu, setNeu] = useState(false);
  if (!zustand) return <p className="mx-auto max-w-6xl px-4 py-12 text-muted">Lädt …</p>;
  if (zustand.beamer && zustand.raum) return <SSpiel raum={zustand.raum} beamer neu={false} onVerlassen={() => wechseln(null)} />;
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 md:px-8">
      <h1 className="breit text-[clamp(36px,6vw,64px)] leading-none">Stadt Land Fluss</h1>
      <p className="mt-3 mb-8 max-w-prose text-muted">Ein Buchstabe, eure Kategorien, die Uhr läuft. Danach prüft das Spiel jede Antwort vor und rechnet die Punkte aus. Was nicht zählt, könnt ihr gemeinsam ablehnen. Bots spielen auf Wunsch mit.</p>
      {zustand.raum
        ? <SSpiel raum={zustand.raum} beamer={false} neu={neu} onVerlassen={() => { setNeu(false); wechseln(null); }} />
        : <RaumWahl spiel="slf" onRaum={(r, n) => { setNeu(n); wechseln(r); }} />}
    </div>
  );
}

function SSpiel({ raum, beamer, neu, onVerlassen }: { raum: string; beamer: boolean; neu: boolean; onVerlassen: () => void }) {
  const daRef = useRef<string[]>([]);
  const r = useSpielraum<SStand, SAktion>({
    spiel: "slf", raum, rolle: beamer ? "beamer" : "spieler",
    aktion: (s, a, von, name, jetzt) => sAktion(s, a, von, name, jetzt, daRef.current),
    takt: sTakt,
  });
  const { stand, uid, host, schicke } = r;
  useEffect(() => { daRef.current = mitspieler(r.anwesend).map((p) => p.uid); });

  const eroeffnet = useRef(false);
  useEffect(() => {
    if (!neu || eroeffnet.current || !uid || stand) return;
    eroeffnet.current = true;
    r.eroeffnen({ ...anfang(), thema: rundUmSilvester() ? "silvester" : "klassisch" });
  });

  // Eigene Antworten bleiben bis zum Ende der Zeit nur auf diesem Gerät
  const speicher = stand ? `slf-${stand.host}-${raum}-${stand.runde}` : null;
  const [werte, setWerte] = useState<string[]>([]);
  useEffect(() => {
    const t = setTimeout(() => { try { setWerte(speicher ? JSON.parse(localStorage.getItem(speicher) ?? "[]") : []); } catch { setWerte([]); } }, 0);
    return () => clearTimeout(t);
  }, [speicher]);
  const aendern = (i: number, w: string) => {
    const n = [...werte]; n[i] = w; setWerte(n);
    if (speicher) try { localStorage.setItem(speicher, JSON.stringify(n)); } catch { /* egal */ }
    const voll = n.filter((x) => x?.trim()).length;
    if (stand && voll !== (stand.fortschritt[uid ?? ""] ?? 0)) schicke({ a: "fortschritt", n: voll });
  };
  const gesendet = useRef<string | null>(null);
  const dabei = !beamer && !!stand && stand.spieler.some((p) => p.uid === uid);
  useEffect(() => {
    if (!stand || !dabei || stand.phase !== "pruefen" || !speicher || gesendet.current === speicher) return;
    gesendet.current = speicher;
    schicke({ a: "antworten", werte });
  }, [stand, dabei, speicher, werte, schicke]);

  const rest = useRestzeit(stand?.phase === "schreiben" ? stand.bis : null, r.jetzt);
  const nameVon = (u: string | null) => stand?.spieler.find((p) => p.uid === u)?.name ?? "Jemand";
  const oben = beamer
    ? <>Mitspielen: Stadt Land Fluss → Raum <span className="breit text-[1.35em] tabular-nums">{raum}</span></>
    : <>Raum {raum}{stand && stand.runde > 0 && stand.phase !== "ende" && <> · Runde {stand.runde} von {stand.runden}</>}</>;

  const buehne = (
    <PartyBuehne beamer={beamer} winter={stand?.thema === "silvester" && (stand.phase === "warten" || stand.phase === "ende")} oben={oben}>
      {!stand ? (
        <div className="m-auto text-center">
          <p className="breit text-[clamp(28px,6cqw,110px)]">Stadt Land Fluss</p>
          <p className="mt-3 text-[max(15px,1.8cqw)] font-semibold">{r.ohneLeitung ? "In diesem Raum ist gerade niemand, der ihn leitet." : r.verbunden ? "Warte auf die Leitung des Raums …" : "Verbinde …"}</p>
          {r.ohneLeitung && !beamer && <Button className="mt-5" onClick={() => r.eroeffnen({ ...anfang(), thema: rundUmSilvester() ? "silvester" : "klassisch" })}>Raum selbst leiten</Button>}
        </div>
      ) : stand.phase === "warten" ? (
        <Warteraum stand={stand} raum={raum} beamer={beamer} />
      ) : stand.phase === "schreiben" ? (
        <Schreiben stand={stand} beamer={beamer} dabei={dabei} werte={werte} rest={rest} aendern={aendern} schicke={schicke} />
      ) : stand.phase === "pruefen" ? (
        <Pruefen stand={stand} uid={uid} beamer={beamer} dabei={dabei} host={host} nameVon={nameVon} schicke={schicke} />
      ) : (
        <Ende stand={stand} />
      )}
    </PartyBuehne>
  );
  if (beamer) return buehne;
  return (
    <div>
      <RaumLeiste raum={raum} anwesend={r.anwesend} verbunden={r.verbunden} hostWeg={r.hostWeg} onUebernehmen={r.uebernehmen} onVerlassen={onVerlassen} />
      {buehne}
      {stand && host && <Leitung stand={stand} schicke={schicke} anzahl={mitspieler(r.anwesend).length} />}
      {stand && !host && stand.phase === "warten" && <p className="mt-4 text-muted">{nameVon(stand.host)} startet das Spiel, sobald alle da sind.</p>}
    </div>
  );
}

function Warteraum({ stand, raum, beamer }: { stand: SStand; raum: string; beamer: boolean }) {
  return (
    <div className="my-auto grid gap-[3cqw] @3xl:grid-cols-[1fr_auto] @3xl:items-end">
      <div>
        <p className="breit text-[clamp(30px,5.5cqw,130px)] leading-[.92]">Stadt Land Fluss</p>
        <p className="mt-[1.5cqw] max-w-[60ch] text-[max(15px,1.9cqw)] font-semibold leading-snug">{stand.kategorien.map((k) => k.name).join(", ")}</p>
        <ul className="mt-[2.5cqw] flex flex-wrap gap-2">
          {stand.spieler.map((p) => <li key={p.uid} className="kante kante-s bg-white/10 px-3 py-1.5 text-[max(14px,1.5cqw)] font-semibold">{p.name}</li>)}
          {Array.from({ length: stand.bots }, (_, i) => <li key={i} className="kante kante-s border border-white/40 px-3 py-1.5 text-[max(14px,1.5cqw)] font-semibold">Bot {i + 1}</li>)}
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

/** Der Buchstabe der Runde. Ist er neu, laufen erst ein paar zufällige Buchstaben durch, dann steht er fest. */
function Buchstabe({ b, gross }: { b: string; gross: boolean }) {
  const bewegt = useBewegung();
  const [rollt, setRollt] = useState<string | null>(null);
  const zuletzt = useRef<string | null>(null);
  useEffect(() => {
    const vorher = zuletzt.current; zuletzt.current = b;
    if (!bewegt || vorher === b || b === "?") return;
    const abc = "ABCDEFGHIJKLMNOPRSTUVWZ";
    const t0 = setTimeout(() => setRollt(abc[Math.floor(Math.random() * abc.length)]), 0);
    const i = setInterval(() => setRollt(abc[Math.floor(Math.random() * abc.length)]), 70);
    const t1 = setTimeout(() => { clearInterval(i); setRollt(null); }, 900);
    return () => { clearTimeout(t0); clearTimeout(t1); clearInterval(i); };
  }, [b, bewegt]);
  return (
    <span aria-label={`Buchstabe ${b}`} className={cn("kante brand breit grid aspect-square place-items-center leading-none", gross ? "w-[min(34cqw,52svh)] text-[min(24cqw,38svh)]" : "w-20 text-6xl")}>
      <span key={rollt ? "rollt" : b} className={cn(!rollt && bewegt && "ani-pop", rollt && "opacity-60")}>{rollt ?? b}</span>
    </span>
  );
}

function Schreiben({ stand, beamer, dabei, werte, rest, aendern, schicke }: {
  stand: SStand; beamer: boolean; dabei: boolean; werte: string[]; rest: number | null; aendern: (i: number, w: string) => void; schicke: (a: SAktion) => void;
}) {
  const voll = stand.kategorien.every((_, i) => werte[i]?.trim());
  const zeit = rest !== null && <p key={rest <= 10 ? rest : "x"} className={cn("breit tabular-nums leading-none", beamer ? "text-[clamp(40px,8cqw,170px)]" : "text-5xl", rest <= 10 && "ani-pop text-[#ff4d4f]")} aria-label={`${rest} Sekunden`}>{rest}</p>;
  const stopp = stand.gestoppt && <p className="kante kante-s bg-white/15 px-3 py-2 text-[max(15px,1.8cqw)] font-semibold">{stand.gestoppt} hat Stopp gerufen. Noch höchstens {STOPP_MS / 1000} Sekunden.</p>;
  if (beamer || !dabei) {
    return (
      <div className="my-auto grid items-center gap-[4cqw] @3xl:grid-cols-[auto_1fr]">
        <Buchstabe b={stand.buchstabe ?? "?"} gross />
        <div className="grid content-center gap-[2cqw]">
          {zeit}
          {stopp}
          <ul className="grid gap-1.5 text-[max(14px,1.6cqw)]">
            {stand.spieler.filter((p) => !istBot(p.uid)).map((p) => {
              const n = stand.fortschritt[p.uid] ?? 0;
              return (
                <li key={p.uid} className="flex items-center gap-3">
                  <span className="w-[14ch] truncate font-semibold">{p.name}</span>
                  <span className="flex gap-1" aria-label={`${n} von ${stand.kategorien.length}`}>
                    {stand.kategorien.map((_, i) => <span key={i} className={cn("size-[max(10px,1.1cqw)]", i < n ? "bg-white" : "border border-white/50")} />)}
                  </span>
                </li>
              );
            })}
          </ul>
          {!dabei && !beamer && <p className="font-semibold">Diese Runde läuft schon. Bei der nächsten bist du dabei.</p>}
        </div>
      </div>
    );
  }
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-4">
        <Buchstabe b={stand.buchstabe ?? "?"} gross={false} />
        <div className="mr-auto">
          <p className="font-semibold">Alles mit {stand.buchstabe}</p>
          <p className="text-sm text-white/85">Die anderen sehen deine Antworten erst, wenn die Zeit um ist.</p>
        </div>
        {zeit}
      </div>
      {stopp}
      <div className="grid gap-2 sm:grid-cols-2">
        {stand.kategorien.map((k, i) => (
          <label key={i} className="grid gap-1">
            <span className="text-sm font-semibold">{k.name}</span>
            <input value={werte[i] ?? ""} onChange={(e) => aendern(i, e.target.value)} maxLength={60} autoComplete="off" autoCapitalize="words" spellCheck={false} enterKeyHint="next"
              placeholder={`${stand.buchstabe} …`} className="h-12 border-b-2 border-white/40 bg-white/10 px-3 text-lg text-white outline-none placeholder:text-white/60 focus:border-white" />
          </label>
        ))}
      </div>
      {stand.stopp && !stand.gestoppt && (
        <Button className="h-14 text-xl" disabled={!voll} onClick={() => schicke({ a: "stopp" })}>{voll ? "Stopp!" : "Stopp, sobald alles ausgefüllt ist"}</Button>
      )}
    </div>
  );
}

const STATUS: Record<Bewertung["status"], string> = { ok: "", leer: "leer", buchstabe: "falscher Buchstabe", veto: "abgelehnt" };

function Pruefen({ stand, uid, beamer, dabei, host, nameVon, schicke }: {
  stand: SStand; uid: string | null; beamer: boolean; dabei: boolean; host: boolean; nameVon: (u: string | null) => string; schicke: (a: SAktion) => void;
}) {
  const w = wertung(stand);
  const menschen = stand.spieler.filter((p) => !istBot(p.uid));
  const fehlt = menschen.filter((p) => !stand.antworten[p.uid]);
  const ichFertig = !!uid && stand.fertig.includes(uid);
  const kopf = (
    <div className="flex flex-wrap items-center gap-4">
      <Buchstabe b={stand.buchstabe ?? "?"} gross={false} />
      <div className="mr-auto">
        <p className={cn("breit leading-none", beamer ? "text-[clamp(28px,4cqw,80px)]" : "text-3xl")}>Auswertung</p>
        <p className="mt-1 text-[max(14px,1.4cqw)] font-semibold">
          {fehlt.length ? `Warte auf die Antworten von ${fehlt.map((p) => p.name).join(", ")} …` : `${stand.fertig.length} von ${menschen.length} sind fertig mit Prüfen`}
        </p>
      </div>
    </div>
  );

  if (beamer) {
    return (
      <div className="grid min-h-0 gap-[1.5cqw]">
        {kopf}
        <div className="min-h-0 overflow-auto">
          <table className="w-full border-separate border-spacing-[3px] text-[max(12px,1.15cqw)]">
            <thead>
              <tr>
                <th className="text-left font-semibold" />
                {stand.kategorien.map((k, i) => <th key={i} className="px-2 py-1 text-left font-semibold">{k.name}</th>)}
                <th className="px-2 py-1 text-right font-semibold">Runde</th>
              </tr>
            </thead>
            <tbody>
              {stand.spieler.map((p) => (
                <tr key={p.uid}>
                  <th className="whitespace-nowrap pr-2 text-left font-semibold">{p.name}</th>
                  {(w[p.uid] ?? []).map((b, i) => (
                    <td key={i} className={cn("px-2 py-1.5 align-top", b.status === "ok" ? (b.punkte === 20 ? "bg-[#0f5a2c]" : "bg-white/10") : "bg-transparent text-white/80")}>
                      <span className={cn("block font-semibold", b.status === "veto" && "line-through")}>{b.text || "–"}</span>
                      <span className="tabular-nums">{b.status === "ok" ? `${b.punkte}` : STATUS[b.status]}{b.gegen > 0 && b.status !== "veto" ? `, ${b.gegen}× dagegen` : ""}</span>
                    </td>
                  ))}
                  <td className="px-2 py-1.5 text-right align-top font-semibold tabular-nums">{(w[p.uid] ?? []).reduce((a, b) => a + b.punkte, 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      {kopf}
      <div className="grid gap-3 md:grid-cols-2">
        {stand.kategorien.map((k, i) => (
          <section key={i} className="kante bg-white/[.07] p-3">
            <h3 className="breit mb-2 text-lg">{k.name}</h3>
            <ul className="grid gap-1.5">
              {stand.spieler.map((p) => {
                const b = w[p.uid]?.[i];
                if (!b) return null;
                const meins = p.uid === uid, dagegen = !!uid && (stand.veto[`${p.uid}|${i}`] ?? []).includes(uid);
                return (
                  <li key={p.uid} className={cn("grid grid-cols-[1fr_auto] items-center gap-x-3 px-2.5 py-1.5", b.status === "ok" ? "bg-white/10" : "bg-transparent")}>
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-semibold text-white/85">{p.name}{meins && " (du)"}</span>
                      <span className={cn("block truncate font-semibold", b.status === "veto" && "line-through", !b.text && "text-white/70")}>{b.text || "–"}</span>
                      <span className="flex flex-wrap gap-x-2 text-xs">
                        {b.status !== "ok" && b.status !== "leer" && <span className="font-semibold text-[#ff8a8a]">{STATUS[b.status]}</span>}
                        {b.text && b.status !== "buchstabe" && hatListe(k.id) && <span>{b.bekannt ? "✓ steht in der Liste" : "? nicht in der Liste"}</span>}
                        {b.gleich && b.status === "ok" && <span>doppelt</span>}
                        {b.gegen > 0 && <span>{b.gegen}× dagegen</span>}
                      </span>
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="breit tabular-nums">{b.punkte}</span>
                      {dabei && !meins && b.text && b.status !== "buchstabe" && (
                        <button type="button" aria-pressed={dagegen} onClick={() => schicke({ a: "veto", fuer: p.uid, kat: i, an: !dagegen })}
                          className={cn("kante kante-s px-2 py-1 text-xs font-semibold", dagegen ? "bg-[#e30009]" : "bg-white/10 hover:bg-white/20")}>
                          {dagegen ? "zählt nicht ✕" : "zählt nicht?"}
                        </button>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {dabei && <Button onClick={() => schicke({ a: "fertig", an: !ichFertig })} variant={ichFertig ? "outline" : "default"}>{ichFertig ? "Doch noch nicht fertig" : "Passt, weiter"}</Button>}
        {host && <Button variant="outline" onClick={() => schicke({ a: "weiter" })}>Punkte jetzt eintragen</Button>}
        <p className="text-sm text-white/85">Abgelehnt ist eine Antwort, wenn mehr als die Hälfte der anderen „zählt nicht“ drückt. Weiter geht es, wenn alle fertig sind.</p>
      </div>
      {stand.runde > 1 && <p className="text-sm text-white/85">Stand vor dieser Runde: {[...stand.spieler].sort((a, b) => b.punkte - a.punkte).map((p) => `${nameVon(p.uid)} ${p.punkte}`).join(", ")}</p>}
    </div>
  );
}

function Ende({ stand }: { stand: SStand }) {
  const liste = [...stand.spieler].sort((a, b) => b.punkte - a.punkte);
  return (
    <div className="my-auto grid gap-[2cqw] @3xl:grid-cols-[1fr_minmax(0,40%)] @3xl:items-center">
      <Konfetti an />
      <div>
        <p className="text-[max(15px,1.8cqw)] font-semibold">Gewonnen hat</p>
        <p className="ani-pop breit origin-left text-[clamp(40px,9cqw,190px)] leading-[.9]">{liste[0]?.name ?? "niemand"}</p>
        <p className="mt-2 text-[max(15px,1.8cqw)] font-semibold tabular-nums">{liste[0]?.punkte ?? 0} Punkte</p>
      </div>
      <ol className="grid gap-1 text-[max(14px,1.35cqw)]">
        {liste.map((p, i) => (
          <li key={p.uid} className={cn("kante kante-s flex items-center gap-2 px-2.5 py-1.5", i === 0 ? "brand" : "bg-white/10")}>
            <span className="w-6 text-right tabular-nums">{i + 1}.</span>
            <span className="min-w-0 flex-1 truncate font-semibold">{p.name}</span>
            <span className="text-xs tabular-nums">+{stand.letzte[p.uid] ?? 0}</span>
            <span className="breit tabular-nums">{p.punkte}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Leitung({ stand, schicke, anzahl }: { stand: SStand; schicke: (a: SAktion) => void; anzahl: number }) {
  const [eigene, setEigene] = useState("");
  const gewaehlt = (id: string) => stand.kategorien.some((k) => k.id === id);
  const setzen = (kategorien: SKat[]) => schicke({ a: "einstellen", kategorien });
  if (stand.phase !== "warten") {
    return (
      <div className="kante mt-4 flex flex-wrap items-center gap-3 bg-card p-4">
        <p className="mr-auto text-sm text-muted">Du leitest den Raum. Die Zeit läuft von selbst ab, die Auswertung geht weiter, wenn alle fertig sind.</p>
        {stand.phase === "schreiben" && <Button size="sm" variant="outline" onClick={() => schicke({ a: "weiter" })}>Zeit jetzt beenden</Button>}
        {stand.phase === "ende"
          ? <><Button size="sm" onClick={() => schicke({ a: "start" })}>Noch ein Spiel</Button><Button size="sm" variant="outline" onClick={() => schicke({ a: "neu" })}>Zurück zum Warteraum</Button></>
          : <Bestaetigen titel="Spiel beenden" frage="Punkte werden gelöscht, alle landen wieder im Warteraum." aktion="Beenden" onBestaetigt={() => schicke({ a: "neu" })}
              ausloeser={(auf) => <Button size="sm" variant="outline" onClick={auf}>Spiel beenden</Button>} />}
      </div>
    );
  }
  return (
    <div className="kante mt-4 grid gap-6 bg-card p-5 lg:grid-cols-[3fr_2fr]">
      <div className="grid content-start gap-3">
        <h2 className="breit text-xl">Kategorien</h2>
        <ol className="flex flex-wrap gap-2">
          {stand.kategorien.map((k, i) => (
            <li key={`${k.id}-${i}`} className="kante kante-s flex items-center gap-2 bg-foreground text-background px-3 py-1.5 text-sm font-semibold">
              {k.name}
              <button type="button" aria-label={`${k.name} entfernen`} disabled={stand.kategorien.length <= 1} onClick={() => setzen(stand.kategorien.filter((_, j) => j !== i))} className="font-bold disabled:opacity-40">✕</button>
            </li>
          ))}
        </ol>
        <p className="text-sm font-semibold">Dazunehmen</p>
        <div className="flex flex-wrap gap-1.5">
          {STANDARD.filter((k) => !gewaehlt(k.id)).map((k) => (
            <button key={k.id} type="button" onClick={() => setzen([...stand.kategorien, k])} className="kante kante-s bg-foreground/[.07] px-3 py-1.5 text-sm font-semibold hover:bg-foreground/[.12]">+ {k.name}</button>
          ))}
        </div>
        <form className="flex gap-2" onSubmit={(e) => {
          e.preventDefault();
          const n = eigene.trim();
          if (!n) return;
          setzen([...stand.kategorien, { id: `eigen-${Date.now().toString(36)}`, name: n.slice(0, 30) }]); setEigene("");
        }}>
          <input value={eigene} onChange={(e) => setEigene(e.target.value)} maxLength={30} placeholder="Eigene Kategorie, z. B. Kneipe" aria-label="Eigene Kategorie"
            className="h-10 min-w-0 flex-1 border-b-2 border-border bg-foreground/[.04] px-3 outline-none focus:border-primary" />
          <Button size="sm" className="h-10" disabled={!eigene.trim() || stand.kategorien.length >= 12}>Dazu</Button>
        </form>
        <p className="text-xs text-muted">Bei Stadt, Land, Fluss, Beruf, Tier, Pflanze, Getränk, Essen und Sportart prüft das Spiel gegen eine Liste. Sonst nur den Anfangsbuchstaben, den Rest entscheidet ihr.</p>
      </div>
      <div className="grid content-start gap-4">
        <h2 className="breit text-xl">Einstellungen</h2>
        <div className="grid grid-cols-2 gap-3">
          <label className="grid gap-1 text-sm font-semibold">Runden
            <select value={stand.runden} onChange={(e) => schicke({ a: "einstellen", runden: Number(e.target.value) })} className="h-10 border-b-2 border-border bg-foreground/[.04] px-2">
              {[3, 5, 8, 10].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-semibold">Zeit pro Runde
            <select value={stand.dauer} onChange={(e) => schicke({ a: "einstellen", dauer: Number(e.target.value) })} className="h-10 border-b-2 border-border bg-foreground/[.04] px-2">
              {[60, 90, 120, 180].map((n) => <option key={n} value={n}>{n} Sekunden</option>)}
            </select>
          </label>
        </div>
        <label className="flex items-start gap-2 text-sm font-semibold">
          <input type="checkbox" checked={stand.stopp} onChange={(e) => schicke({ a: "einstellen", stopp: e.target.checked })} className="mt-0.5 size-4 accent-[#d40000]" />
          <span>Stopp rufen erlaubt<span className="block font-normal text-muted">Wer alles ausgefüllt hat, ruft Stopp. Dann bleiben allen noch {STOPP_MS / 1000} Sekunden.</span></span>
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-semibold">Bots</span>
          <Button size="sm" variant="outline" aria-label="Einen Bot weniger" disabled={stand.bots === 0} onClick={() => schicke({ a: "einstellen", bots: stand.bots - 1 })}>−</Button>
          <span className="w-6 text-center font-semibold tabular-nums">{stand.bots}</span>
          <Button size="sm" variant="outline" aria-label="Einen Bot mehr" disabled={stand.bots >= 8} onClick={() => schicke({ a: "einstellen", bots: stand.bots + 1 })}>+</Button>
          <span className="text-xs text-muted">Bots antworten aus den Listen, bei Name und eigenen Kategorien lassen sie das Feld leer.</span>
        </div>
        <StufeWahl wert={stand.stufe ?? "mittel"} setzen={(stufe) => schicke({ a: "einstellen", stufe })}
          text={{ leicht: "Nur häufige Anfangsbuchstaben. Bots lassen oft Felder leer.", mittel: "Alle Buchstaben außer Q, X und Y.", schwer: "Seltene Buchstaben wie C, J, V kommen doppelt so oft. Bots wissen fast immer etwas." }[stand.stufe ?? "mittel"]} />
        <div role="radiogroup" aria-label="Aussehen" className="flex gap-2">
          {(["silvester", "klassisch"] as const).map((t) => (
            <button key={t} type="button" role="radio" aria-checked={stand.thema === t} onClick={() => schicke({ a: "einstellen", thema: t })}
              className={cn("kante kante-s px-3 py-2 text-sm font-semibold", stand.thema === t ? "bg-foreground text-background" : "bg-foreground/[.06]")}>{t === "silvester" ? "Silvester" : "Klassisch"}</button>
          ))}
        </div>
        <Button disabled={anzahl < 1} onClick={() => schicke({ a: "start" })}>
          {anzahl === 1 && !stand.bots ? "Alleine ausprobieren" : `Spiel starten mit ${anzahl}${stand.bots ? ` und ${stand.bots} ${stand.bots === 1 ? "Bot" : "Bots"}` : ""}`}
        </Button>
      </div>
    </div>
  );
}
