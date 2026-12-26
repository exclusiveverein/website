"use client";
import { useEffect, useRef, useState } from "react";
import { Bestaetigen } from "@/components/ui/bestaetigen";
import { Button } from "@/components/ui/button";
import { CHRONIK } from "@/lib/chronik";
import {
  anfang, besitzVon, brett, bebautImUmfeld, FARBEN, gAktion, grundmiete, GRUPPEN_FARBEN, gruppeKomplett, gTakt, istBot, kannAbreissen, kannBauen,
  kannVerkaufen, miete, orteAusChronik, ortMiete, vermoegen, WAEHRUNG, ZELLE_FELD, ZELLE_PREIS, type Feld, type GAktion, type GStand, type Handel,
} from "@/lib/gildenland";
import { mitspieler, rundUmSilvester } from "@/lib/party-kanal";
import { useBewegung } from "@/lib/bewegung";
import { spielName, useSpielTitel } from "@/lib/inhalte";

/** Name des Spiels für Mitglieder (bekannter Name aus der Datenbank, sonst Gildenland). */
const NAME = () => spielName("gildenland", "Gildenland");
import { FliegendeZahlen, Konfetti, ZaehlZahl } from "@/components/effekte";
import { cn } from "@/lib/utils";
import { StufeWahl } from "@/components/stufe-wahl";
import { PartyBuehne, RaumLeiste, RaumWahl, useRaumAusAdresse, useRestzeit, useSpielraum } from "./spielraum";

const G = WAEHRUNG;

/** /gildenland: Raum wählen, mitspielen oder (?beamer=<raum>) das Brett für alle zeigen. */
export function GildenlandSeite() {
  const { zustand, wechseln } = useRaumAusAdresse("gildenland");
  useSpielTitel("gildenland", "Gildenland");
  const [neu, setNeu] = useState(false);
  if (!zustand) return <p className="mx-auto max-w-6xl px-4 py-12 text-muted">Lädt …</p>;
  if (zustand.beamer && zustand.raum) return <GSpiel raum={zustand.raum} beamer neu={false} onVerlassen={() => wechseln(null)} />;
  return (
    <div className={cn("mx-auto px-4 py-10 md:px-8", zustand.raum ? "max-w-7xl" : "max-w-6xl")}>
      <h1 className="breit text-[clamp(36px,6vw,64px)] leading-none">{NAME()}</h1>
      <p className="mt-3 mb-8 max-w-prose text-muted">Mit den Orten eurer Treffen: würfeln, kaufen, Miete kassieren, Zelte und Hütten bauen. Gehandelt wird am Handy, wer nicht kauft, lässt versteigern. Nach der eingestellten Zeit gewinnt, wer das meiste Vermögen hat.</p>
      {zustand.raum
        ? <GSpiel raum={zustand.raum} beamer={false} neu={neu} onVerlassen={() => { setNeu(false); wechseln(null); }} />
        : <RaumWahl spiel="gildenland" onRaum={(r, n) => { setNeu(n); wechseln(r); }} />}
    </div>
  );
}

const neuerStand = () => ({ ...anfang(), felder: brett(orteAusChronik(CHRONIK)), thema: rundUmSilvester() ? "silvester" as const : "klassisch" as const });

function GSpiel({ raum, beamer, neu, onVerlassen }: { raum: string; beamer: boolean; neu: boolean; onVerlassen: () => void }) {
  const daRef = useRef<string[]>([]);
  const r = useSpielraum<GStand, GAktion>({
    spiel: "gildenland", raum, rolle: beamer ? "beamer" : "spieler",
    aktion: (s, a, von, _n, jetzt) => gAktion(s, a, von, jetzt, daRef.current),
    takt: (s, jetzt, da) => gTakt(s, jetzt, da),
  });
  const { stand, uid, host, schicke } = r;
  useEffect(() => { daRef.current = mitspieler(r.anwesend).map((p) => p.uid); });
  const eroeffnet = useRef(false);
  useEffect(() => {
    if (!neu || eroeffnet.current || !uid || stand) return;
    eroeffnet.current = true;
    r.eroeffnen(neuerStand());
  });
  const [auswahl, setAuswahl] = useState<number | null>(null);
  const rest = useRestzeit(stand?.phase === "spiel" ? stand.ende : null, r.jetzt);

  const oben = beamer
    ? <>Mitspielen: {NAME()} → Raum <span className="breit text-[1.35em] tabular-nums">{raum}</span></>
    : <>Raum {raum}{stand?.phase === "spiel" && <> · Runde {stand.runde}</>}</>;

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
        <div className={cn("grid min-h-0 flex-1 gap-[max(12px,2cqw)]", beamer ? "grid-cols-[auto_minmax(0,1fr)] items-start" : "@4xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]")}>
          <Brett stand={stand} beamer={beamer} rest={rest} auswahl={auswahl} onFeld={setAuswahl} uid={beamer ? null : uid} />
          {beamer ? <BeamerSeite stand={stand} /> : (
            <Panel stand={stand} uid={uid} host={host} schicke={schicke} jetzt={r.jetzt} auswahl={auswahl} setAuswahl={setAuswahl} />
          )}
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

/** Kurze Namen für die Ecken, damit sie groß lesbar bleiben. */
const ECKEN: Partial<Record<Feld["art"], string>> = { start: "Start ←", zelle: "Zelle", frei: "Lager­feuer", inzelle: "Ab in die Zelle" };

/** Position im 9×9-Raster: 0 unten rechts, dann gegen den Uhrzeigersinn. */
function rasterPos(i: number): [number, number] {
  if (i <= 8) return [9, 9 - i];
  if (i <= 16) return [9 - (i - 8), 1];
  if (i <= 24) return [1, 1 + (i - 16)];
  return [1 + (i - 24), 9];
}

/** Zwei Würfel. Bei jedem neuen Wurf (kennung) rollen sie kurz durch zufällige Augen, bevor das Ergebnis liegen bleibt. */
function WuerfelPaar({ wurf, kennung }: { wurf: [number, number]; kennung: string }) {
  const bewegt = useBewegung();
  const [rollt, setRollt] = useState<[number, number] | null>(null);
  const zuletzt = useRef(kennung);
  useEffect(() => {
    if (zuletzt.current === kennung) return;
    zuletzt.current = kennung;
    if (!bewegt) return;
    const zufall = (): [number, number] => [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)];
    const t0 = setTimeout(() => setRollt(zufall()), 0);
    const i = setInterval(() => setRollt(zufall()), 75);
    const t1 = setTimeout(() => { clearInterval(i); setRollt(null); }, 560);
    return () => { clearTimeout(t0); clearTimeout(t1); clearInterval(i); };
  }, [kennung, bewegt]);
  const zeige = rollt ?? wurf;
  return (
    <span className="flex items-center gap-[2cqw]">
      <span key={`${kennung}-a`} className={cn(bewegt && "ani-wurf")}><Wuerfel augen={zeige[0]} /></span>
      <span key={`${kennung}-b`} className={cn(bewegt && "ani-wurf")} style={{ animationDelay: "60ms" }}><Wuerfel augen={zeige[1]} /></span>
    </span>
  );
}

/** Angezeigte Positionen der Figuren: Sie laufen Feld für Feld zum neuen Platz, in die Zelle springen sie. */
function useLaufwege(stand: GStand) {
  const bewegt = useBewegung();
  const gezeigt = useRef<Record<string, number>>({});
  const [, neu] = useState(0);
  const kennung = stand.spieler.map((p) => `${p.uid}:${p.pos}:${p.zelle}`).join("|");
  useEffect(() => {
    const uhr: number[] = [];
    for (const p of stand.spieler) {
      const von = gezeigt.current[p.uid];
      if (von === undefined || !bewegt) { gezeigt.current[p.uid] = p.pos; continue; }
      if (von === p.pos) continue;
      const n = stand.felder.length, vor = (p.pos - von + n) % n, zurueck = (von - p.pos + n) % n;
      const schritte = (start: number, anzahl: number, richtung: 1 | -1) => Array.from({ length: anzahl }, (_, k) => (start + richtung * (k + 1) + n) % n);
      let weg: number[];
      if (p.zelle > 0 && p.pos === ZELLE_FELD) {
        const bisEcke = (24 - von + n) % n;
        weg = bisEcke > 0 && bisEcke <= 12 ? [...schritte(von, bisEcke, 1), p.pos] : [p.pos];
      } else weg = zurueck <= 3 ? schritte(von, zurueck, -1) : schritte(von, vor, 1);
      const takt = Math.min(160, 1300 / weg.length);
      weg.forEach((f, k) => uhr.push(window.setTimeout(() => { gezeigt.current[p.uid] = f; neu((x) => x + 1); }, takt * (k + 1))));
    }
    uhr.push(window.setTimeout(() => neu((x) => x + 1), 0));
    return () => uhr.forEach(clearTimeout);
  }, [kennung, bewegt]); // eslint-disable-line react-hooks/exhaustive-deps
  return (uid: string, echt: number) => gezeigt.current[uid] ?? echt;
}

function Wuerfel({ augen }: { augen: number }) {
  const punkte: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  return (
    <span role="img" aria-label={`${augen}`} className="grid aspect-square w-[max(30px,4.2cqw)] grid-cols-3 grid-rows-3 gap-[8%] bg-white p-[14%] [clip-path:polygon(14%_0,100%_0,100%_86%,86%_100%,0_100%,0_14%)]">
      {Array.from({ length: 9 }, (_, k) => <span key={k} className={cn("rounded-full", punkte[augen]?.includes(k) ? "bg-black" : "")} />)}
    </span>
  );
}

function Brett({ stand, beamer, rest, auswahl, onFeld, uid }: { stand: GStand; beamer: boolean; rest: number | null; auswahl: number | null; onFeld: (f: number | null) => void; uid: string | null }) {
  const dran = stand.spieler[stand.dran];
  const position = useLaufwege(stand);
  return (
    <div className={cn("@container relative grid aspect-square grid-cols-9 grid-rows-9 gap-px border border-white/30 bg-white/30", beamer ? "h-[min(calc(100svh-120px),62cqw)]" : "w-full")}>
      <Konfetti an={stand.phase === "ende"} />
      {stand.felder.map((f, i) => {
        const [zeile, spalte] = rasterPos(i), b = stand.besitz[i], besitzer = b ? stand.spieler.find((p) => p.uid === b.von) : null;
        const hier = stand.spieler.filter((p) => !p.pleite && position(p.uid, p.pos) === i);
        const ecke = i % 8 === 0;
        return (
          <button key={i} type="button" onClick={() => onFeld(auswahl === i ? null : i)} aria-label={`${f.name}${besitzer ? `, gehört ${besitzer.name}` : ""}`}
            style={{ gridRow: zeile, gridColumn: spalte }}
            className={cn("relative flex min-w-0 flex-col overflow-hidden bg-black text-left text-white outline-none focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-white", auswahl === i && "z-10 ring-2 ring-[#e30009]")}>
            {f.art === "ort" && <span aria-hidden className="h-[18%] w-full shrink-0" style={{ background: GRUPPEN_FARBEN[f.gruppe!] }} />}
            <span className={cn("min-h-0 flex-1 overflow-hidden px-[6%] pt-[4%] leading-[1.05] font-semibold break-words hyphens-auto", ecke ? "breit text-[2.1cqw]" : "text-[1.55cqw]")} lang="de">
              {ecke ? ECKEN[f.art] ?? f.name : f.art === "anreise" ? `⇄ ${f.name}` : f.art === "werk" ? `◆ ${f.name}` : f.art === "karte" ? "? Gerücht" : f.name}
            </span>
            {f.preis && !b && <span className="px-[6%] pb-[3%] text-[1.35cqw] tabular-nums opacity-80">{f.preis}</span>}
            {b && b.stufe > 0 && <span key={b.stufe} className="ani-pop origin-left px-[6%] pb-[3%] text-[1.5cqw] font-bold">{b.stufe === 5 ? "⌂ Hütte" : "▲".repeat(b.stufe)}</span>}
            {b && <span key={b.von} aria-hidden className="ani-balken absolute inset-x-0 bottom-0 h-[9%]" style={{ background: FARBEN[besitzer?.farbe ?? 0] }} />}
            {b && <span key={`l-${b.von}`} aria-hidden className="nur-bewegt ani-leuchten pointer-events-none absolute inset-0" />}
            {hier.length > 0 && (
              <span className="absolute right-[4%] bottom-[12%] flex flex-wrap justify-end gap-[2px]">
                {hier.map((p) => (
                  <span key={p.uid} title={p.name} className={cn("ani-hupf grid size-[2.6cqw] place-items-center rounded-full border-2 border-black text-[1.4cqw] font-black text-black", p.uid === dran?.uid && "outline-2 outline-white")} style={{ background: FARBEN[p.farbe] }}>
                    {p.name.charAt(0)}
                  </span>
                ))}
              </span>
            )}
          </button>
        );
      })}
      <div className="col-start-2 col-end-9 row-start-2 row-end-9 flex flex-col items-center justify-center gap-[2cqw] bg-black p-[3cqw] text-center">
        <p className="breit text-[5.5cqw] leading-none">{NAME()}</p>
        {stand.phase === "ende" ? <p className="text-[2.6cqw] font-semibold">{stand.log[stand.log.length - 1]}</p> : (
          <>
            <div className="flex items-center gap-[2cqw]">
              {stand.wurf ? <WuerfelPaar wurf={stand.wurf} kennung={`${stand.zugSeit}-${stand.wurf.join("")}`} /> : <span className="text-[2.2cqw] opacity-80">noch nicht gewürfelt</span>}
            </div>
            <p className="text-[2.6cqw] font-semibold">
              <span className="inline-block size-[2cqw] rounded-full align-middle" style={{ background: FARBEN[dran?.farbe ?? 0] }} /> {dran?.uid === uid ? "Du bist dran" : `${dran?.name} ist dran`}
            </p>
            {stand.karte && <p key={`${stand.zugSeit}-${stand.karte.text}`} className="ani-drehen kante kante-s max-w-[90%] bg-white/10 px-[2cqw] py-[1.2cqw] text-[2.2cqw]"><span className="mb-[.4cqw] block text-[1.6cqw] font-semibold opacity-80">Gerücht</span>{stand.karte.text}</p>}
            {stand.auktion && <p className="text-[2.4cqw] font-semibold">Versteigerung: {stand.felder[stand.auktion.feld].name}, {stand.auktion.hoechst ? `${stand.auktion.hoechst.betrag} ${G}` : "noch kein Gebot"}</p>}
            <ul className="w-full max-w-[90%] text-[1.9cqw] leading-snug opacity-90">
              {stand.log.slice(beamer ? -4 : -3).map((t, k) => <li key={k} className="truncate">{t}</li>)}
            </ul>
            {rest !== null && (rest > 0
              ? <p className="text-[2cqw] tabular-nums opacity-90">noch {Math.floor(rest / 60)}:{String(rest % 60).padStart(2, "0")} Minuten</p>
              : <p className="kante kante-s bg-[#e30009] px-[2cqw] py-[0.8cqw] text-[2.2cqw] font-semibold">Zeit ist um: Diese Runde wird noch zu Ende gespielt.</p>)}
          </>
        )}
      </div>
    </div>
  );
}

/* ---------- Beamer: Spieler und Verlauf ---------- */

function Spielerliste({ stand, gross }: { stand: GStand; gross: boolean }) {
  const liste = stand.phase === "ende" ? [...stand.spieler].sort((a, b) => vermoegen(stand, b.uid) - vermoegen(stand, a.uid)) : stand.spieler;
  return (
    <ul className={cn("grid gap-1", gross ? "text-[max(14px,1.3cqw)]" : "text-sm")}>
      {liste.map((p) => (
        <li key={`${p.uid}-${p.pleite}`} className={cn("kante kante-s relative grid grid-cols-[auto_1fr_auto] items-center gap-x-2 px-2.5 py-1.5", stand.spieler[stand.dran]?.uid === p.uid && stand.phase === "spiel" ? "bg-white/20" : "bg-white/[.07]", p.pleite && "ani-wackeln opacity-60")}>
          <span aria-hidden className="size-3 rounded-full" style={{ background: FARBEN[p.farbe] }} />
          <span className="min-w-0 truncate font-semibold">{p.name}{p.pleite ? " (pleite)" : p.zelle ? " (Zelle)" : ""}</span>
          <span className="relative text-right tabular-nums"><b>{p.geld}</b> <span className="opacity-80">/ {vermoegen(stand, p.uid)}</span><FliegendeZahlen wert={p.geld} className="left-auto right-0 translate-x-0 text-sm" /></span>
        </li>
      ))}
      <li className="px-2.5 text-xs opacity-80">Bargeld / Vermögen in {G}. Vermögen heißt Geld plus Orte zum Kaufpreis plus Zelte und Hütten zum Baupreis. Der farbige Balken unter einem Ort zeigt, wem er gehört.</li>
    </ul>
  );
}

function BeamerSeite({ stand }: { stand: GStand }) {
  const au = stand.auktion;
  return (
    <div className="grid content-start gap-[1.5cqw]">
      {au && (
        <div className="kante brand p-[1.5cqw]">
          <p className="text-[max(14px,1.3cqw)] font-semibold">Versteigerung</p>
          <p className="breit text-[clamp(22px,2.8cqw,60px)] leading-tight">{stand.felder[au.feld].name}</p>
          <p className="text-[max(15px,1.6cqw)] font-semibold">{au.hoechst ? `${au.hoechst.betrag} ${G} von ${stand.spieler.find((p) => p.uid === au.hoechst!.uid)?.name}` : "Noch kein Gebot"}</p>
        </div>
      )}
      <Spielerliste stand={stand} gross />
      <ul className="grid gap-0.5 text-[max(12px,1.05cqw)] opacity-90">
        {stand.log.slice(-9).map((t, k) => <li key={k}>{t}</li>)}
      </ul>
    </div>
  );
}

/* ---------- Spielansicht: eigener Stand, Aktionen, Felder, Handel ---------- */

function Panel({ stand, uid, host, schicke, jetzt, auswahl, setAuswahl }: {
  stand: GStand; uid: string | null; host: boolean; schicke: (a: GAktion) => void; jetzt: () => number; auswahl: number | null; setAuswahl: (f: number | null) => void;
}) {
  const ich = stand.spieler.find((p) => p.uid === uid);
  const dran = stand.phase === "spiel" && !!ich && stand.spieler[stand.dran]?.uid === uid;
  const [gegen, setGegen] = useState<Handel | null>(null);
  if (stand.phase === "ende") {
    return (
      <div className="grid content-start gap-3">
        <p className="breit text-3xl">Abrechnung</p>
        <Spielerliste stand={stand} gross={false} />
        {host && <p className="text-sm text-white/85">Unter dem Brett startest du eine neue Partie.</p>}
      </div>
    );
  }
  return (
    <div className="grid min-w-0 content-start gap-4">
      {auswahl !== null && <FeldInfo stand={stand} feld={auswahl} onZu={() => setAuswahl(null)} />}
      {ich ? <Aktionen stand={stand} uid={uid!} dran={dran} schicke={schicke} /> : <p className="font-semibold">Du schaust zu. Bei der nächsten Partie bist du dabei.</p>}
      {stand.auktion && ich && !ich.pleite && <Auktion stand={stand} uid={uid!} schicke={schicke} jetzt={jetzt} />}
      {ich && !ich.pleite && <EingehenderHandel stand={stand} uid={uid!} schicke={schicke} onGegen={setGegen} />}
      <Spielerliste stand={stand} gross={false} />
      {ich && !ich.pleite && <MeineOrte stand={stand} uid={uid!} dran={dran} schicke={schicke} />}
      {ich && !ich.pleite && <HandelAnbieten key={gegen?.id ?? "neu"} stand={stand} uid={uid!} schicke={schicke} gegen={gegen} onFertig={() => setGegen(null)} />}
      <details className="text-sm">
        <summary className="cursor-pointer font-semibold">Verlauf</summary>
        <ul className="mt-2 grid gap-0.5 text-white/90">{[...stand.log].reverse().slice(0, 25).map((t, k) => <li key={k}>{t}</li>)}</ul>
      </details>
    </div>
  );
}

function FeldInfo({ stand, feld, onZu }: { stand: GStand; feld: number; onZu: () => void }) {
  const f: Feld = stand.felder[feld], b = stand.besitz[feld], wem = b ? stand.spieler.find((p) => p.uid === b.von) : null;
  return (
    <div className="kante relative bg-white/[.08] p-3 text-sm">
      <button type="button" onClick={onZu} aria-label="Schließen" className="absolute top-2 right-3 text-lg font-bold">✕</button>
      <p className="breit text-lg">{f.name}</p>
      {f.art === "ort" && (
        <>
          <p>Preis {f.preis} {G}, ein Zelt kostet {f.haus}. {wem ? `Gehört ${wem.name}.` : "Noch zu haben."}</p>
          <table className="mt-2 w-full max-w-xs text-xs">
            <tbody>
              {["unbebaut", "1 Zelt", "2 Zelte", "3 Zelte", "4 Zelte", "Hütte"].map((t, k) => (
                <tr key={t} className={cn(b?.stufe === k && "font-bold")}><td>{t}</td><td className="text-right tabular-nums">{ortMiete(f.preis!, k)}</td></tr>
              ))}
              <tr><td>ganze Gruppe, unbebaut</td><td className="text-right tabular-nums">{grundmiete(f.preis!) * 2}</td></tr>
            </tbody>
          </table>
        </>
      )}
      {f.art === "anreise" && <p>Preis {f.preis}. Miete 25, 50, 100 oder 200, je nachdem, wie viele Anreisen dieselbe Person hat. {wem ? `Gehört ${wem.name}.` : ""}</p>}
      {f.art === "werk" && <p>Preis {f.preis}. Miete: Augenzahl mal 4, mit beiden ({["Zapfanlage", "Grill"].join(" und ")}) mal 10. {wem ? `Gehört ${wem.name}.` : ""}</p>}
      {f.art === "karte" && <p>Hier gibt es ein Gerücht, mal gut, mal teuer.</p>}
      {f.art === "steuer" && <p>Wer hier landet, zahlt {f.betrag} Vereinsbeitrag an die Bank.</p>}
      {f.art === "start" && <p>Wer über Start zieht, bekommt 200.</p>}
      {f.art === "zelle" && <p>Nur zu Besuch, außer man wurde hergeschickt. Raus kommt man mit einem Pasch, für {ZELLE_PREIS} oder mit einer Freikarte.</p>}
      {f.art === "frei" && <p>Hier passiert nichts. Kurz aufwärmen.</p>}
      {f.art === "inzelle" && <p>Direkt in die Ausnüchterungszelle, ohne über Start.</p>}
    </div>
  );
}

function Aktionen({ stand, uid, dran, schicke }: { stand: GStand; uid: string; dran: boolean; schicke: (a: GAktion) => void }) {
  const ich = stand.spieler.find((p) => p.uid === uid)!;
  const f = stand.felder[ich.pos];
  if (ich.pleite) return <p className="font-semibold">Du bist pleite und schaust jetzt zu.</p>;
  return (
    <div className="kante grid gap-3 bg-white/[.06] p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold"><span aria-hidden className="mr-2 inline-block size-3 rounded-full align-middle" style={{ background: FARBEN[ich.farbe] }} />{ich.name}</p>
        <p className="breit relative text-2xl tabular-nums"><ZaehlZahl wert={ich.geld} /> <span className="text-sm font-semibold">{G}</span><FliegendeZahlen wert={ich.geld} className="text-xl" /></p>
      </div>
      {ich.freikarten > 0 && <p className="text-sm">Du hast {ich.freikarten} Freikarte{ich.freikarten > 1 ? "n" : ""} aus der Zelle.</p>}
      {!dran ? (
        <p className="text-sm text-white/85">{stand.spieler[stand.dran]?.name} ist dran. Handeln kannst du jederzeit.</p>
      ) : stand.schritt === "wuerfeln" ? (
        <div className="flex flex-wrap gap-2">
          {ich.zelle > 0 && <p className="w-full text-sm">Du sitzt in der Zelle (Versuch {ich.zelle} von 3). Mit einem Pasch kommst du raus.</p>}
          <Button key={`${stand.runde}-${stand.dran}-${stand.nochmal}`} className="ani-leuchten h-14 min-w-40 text-xl" onClick={() => schicke({ a: "wuerfeln" })}>{stand.nochmal ? "Pasch: noch mal würfeln" : "Würfeln"}</Button>
          {ich.zelle > 0 && ich.geld >= ZELLE_PREIS && <Button variant="outline" onClick={() => schicke({ a: "zelleZahlen" })}>{ZELLE_PREIS} zahlen und raus</Button>}
          {ich.zelle > 0 && ich.freikarten > 0 && <Button variant="outline" onClick={() => schicke({ a: "zelleKarte" })}>Freikarte nehmen</Button>}
        </div>
      ) : stand.schritt === "kaufen" ? (
        <div className="grid gap-2">
          <p><b>{f.name}</b> ist noch zu haben.</p>
          <div className="flex flex-wrap gap-2">
            <Button className="h-12" disabled={ich.geld < f.preis!} onClick={() => schicke({ a: "kaufen" })}>Kaufen für {f.preis}</Button>
            <Button className="h-12" variant="outline" onClick={() => schicke({ a: "versteigern" })}>Nicht kaufen, versteigern</Button>
          </div>
          {ich.geld < f.preis! && <p className="text-sm text-white/85">Dafür reicht dein Geld nicht. Lass versteigern, dann kannst du auch selbst günstiger mitbieten.</p>}
        </div>
      ) : stand.schritt === "zahlen" && stand.schuld ? (
        <div className="grid gap-2">
          <p>Du musst <b>{stand.schuld.betrag} {G}</b> zahlen{stand.schuld.an ? ` an ${stand.spieler.find((p) => p.uid === stand.schuld!.an)?.name}` : ""}, hast aber nur {ich.geld}. Baue Zelte ab oder verkaufe Orte an die Bank (unten bei deinen Orten).</p>
          <div className="flex flex-wrap gap-2">
            <Button disabled={ich.geld < stand.schuld.betrag} onClick={() => schicke({ a: "zahlen" })}>Bezahlen</Button>
            <Bestaetigen titel="Aufgeben" frage={`Du bist dann pleite.${stand.schuld.an ? " Deine Orte gehen an die Person, der du Geld schuldest." : " Deine Orte gehen zurück an die Bank."}`} aktion="Aufgeben" onBestaetigt={() => schicke({ a: "aufgeben" })}
              ausloeser={(auf) => <Button variant="outline" onClick={auf}>Aufgeben</Button>} />
          </div>
        </div>
      ) : stand.schritt === "fertig" ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button className="h-12" onClick={() => schicke({ a: "zugEnde" })}>Zug beenden</Button>
          <p className="text-sm text-white/85">Vorher kannst du unten bauen oder handeln.</p>
        </div>
      ) : stand.schritt === "auktion" ? <p className="text-sm">Die Versteigerung läuft.</p> : null}
    </div>
  );
}

function Auktion({ stand, uid, schicke, jetzt }: { stand: GStand; uid: string; schicke: (a: GAktion) => void; jetzt: () => number }) {
  const au = stand.auktion!, ich = stand.spieler.find((p) => p.uid === uid)!;
  const rest = useRestzeit(au.bis, jetzt);
  const basis = au.hoechst?.betrag ?? 0, f = stand.felder[au.feld];
  const fuehre = au.hoechst?.uid === uid;
  const [eigen, setEigen] = useState("");
  return (
    <div className="kante brand grid gap-2 p-4">
      <p className="text-sm font-semibold">Versteigerung{rest !== null ? `, noch ${rest} Sekunden` : ""}</p>
      <p className="breit text-2xl">{f.name} <span className="text-base font-semibold">(Preis {f.preis})</span></p>
      <p key={au.hoechst?.betrag ?? 0} className="ani-pop origin-left font-semibold">{au.hoechst ? `${fuehre ? "Du führst" : stand.spieler.find((p) => p.uid === au.hoechst!.uid)?.name + " führt"} mit ${au.hoechst.betrag} ${G}` : "Noch kein Gebot"}</p>
      {!fuehre && (
        <div className="flex flex-wrap gap-2">
          {[10, 50, 100].map((plus) => {
            const b = basis + plus;
            return <button key={plus} type="button" disabled={b > ich.geld} onClick={() => schicke({ a: "bieten", betrag: b })} className="kante kante-s bg-black/40 px-4 py-2 font-semibold hover:bg-black/60 disabled:opacity-40">{b}</button>;
          })}
          <form className="flex gap-1" onSubmit={(e) => { e.preventDefault(); const b = Number(eigen); if (b > basis && b <= ich.geld) { schicke({ a: "bieten", betrag: b }); setEigen(""); } }}>
            <input inputMode="numeric" value={eigen} onChange={(e) => setEigen(e.target.value.replace(/\D/g, ""))} placeholder="Betrag" aria-label="Eigenes Gebot" className="h-10 w-24 border-b-2 border-white/60 bg-black/30 px-2 text-white outline-none placeholder:text-white/70" />
            <button className="kante kante-s bg-black/40 px-3 font-semibold">Bieten</button>
          </form>
        </div>
      )}
    </div>
  );
}

function MeineOrte({ stand, uid, dran, schicke }: { stand: GStand; uid: string; dran: boolean; schicke: (a: GAktion) => void }) {
  const meine = besitzVon(stand, uid).sort((a, b) => a - b);
  const darfBauen = dran && (stand.schritt === "wuerfeln" || stand.schritt === "fertig");
  if (!meine.length) return <p className="text-sm text-white/85">Du hast noch keine Orte.</p>;
  return (
    <div>
      <p className="mb-1.5 font-semibold">Deine Orte</p>
      <ul className="grid gap-1">
        {meine.map((fi) => {
          const f = stand.felder[fi], b = stand.besitz[fi];
          return (
            <li key={fi} className="grid grid-cols-[auto_1fr_auto] items-center gap-x-2 bg-white/[.06] px-2.5 py-1.5 text-sm">
              <span aria-hidden className="h-6 w-1.5" style={{ background: f.art === "ort" ? GRUPPEN_FARBEN[f.gruppe!] : "#888" }} />
              <span className="min-w-0">
                <span className="block truncate font-semibold">{f.name}</span>
                <span className="text-xs text-white/85">
                  {f.art === "ort" ? `${b.stufe === 5 ? "Hütte" : b.stufe ? `${b.stufe} Zelt${b.stufe > 1 ? "e" : ""}` : gruppeKomplett(stand, uid, f.gruppe!) ? "ganze Gruppe" : "unbebaut"}, Miete ${miete(stand, fi, 7)}` : f.art === "werk" ? "Werk" : `Anreise, Miete ${miete(stand, fi, 7)}`}
                </span>
              </span>
              <span className="flex flex-wrap justify-end gap-1">
                {darfBauen && kannBauen(stand, uid, fi) && <button type="button" onClick={() => schicke({ a: "bauen", feld: fi })} className="kante kante-s bg-[#e30009] px-2 py-1 text-xs font-semibold">{b.stufe === 4 ? "Hütte" : "Zelt"} −{f.haus}</button>}
                {kannAbreissen(stand, uid, fi) && <button type="button" onClick={() => schicke({ a: "abreissen", feld: fi })} className="kante kante-s bg-white/15 px-2 py-1 text-xs font-semibold">abbauen +{Math.floor(f.haus! / 2)}</button>}
                {kannVerkaufen(stand, uid, fi) && (
                  <Bestaetigen titel="An die Bank verkaufen" frage={`${f.name} für ${Math.floor(f.preis! / 2)} ${G} an die Bank verkaufen? Danach kann es jeder wieder kaufen.`} aktion="Verkaufen" onBestaetigt={() => schicke({ a: "verkaufen", feld: fi })}
                    ausloeser={(auf) => <button type="button" onClick={auf} className="kante kante-s bg-white/15 px-2 py-1 text-xs font-semibold">Bank +{Math.floor(f.preis! / 2)}</button>} />
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function EingehenderHandel({ stand, uid, schicke, onGegen }: { stand: GStand; uid: string; schicke: (a: GAktion) => void; onGegen: (h: Handel) => void }) {
  const fuerMich = stand.handel.filter((h) => h.an === uid), vonMir = stand.handel.filter((h) => h.von === uid);
  if (!fuerMich.length && !vonMir.length) return null;
  const name = (u: string) => stand.spieler.find((p) => p.uid === u)?.name ?? "?";
  const teile = (fs: number[], g: number) => [...fs.map((f) => stand.felder[f].name), ...(g ? [`${g} ${G}`] : [])].join(", ") || "nichts";
  return (
    <div className="grid gap-2">
      {fuerMich.map((h) => (
        <div key={h.id} className="kante grid gap-2 border-2 border-white bg-white/[.06] p-3 text-sm">
          <p><b>{name(h.von)}</b> bietet dir <b>{teile(h.gibFelder, h.gibGeld)}</b> und möchte dafür <b>{teile(h.nimmFelder, h.nimmGeld)}</b>.</p>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => schicke({ a: "handelAntwort", id: h.id, ja: true })}>Annehmen</Button>
            <Button size="sm" variant="outline" onClick={() => schicke({ a: "handelAntwort", id: h.id, ja: false })}>Ablehnen</Button>
            <Button size="sm" variant="outline" onClick={() => onGegen(h)}>Gegenangebot</Button>
          </div>
        </div>
      ))}
      {vonMir.map((h) => (
        <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 bg-white/[.06] p-3 text-sm">
          <p>Dein Angebot an {name(h.an)}: {teile(h.gibFelder, h.gibGeld)} gegen {teile(h.nimmFelder, h.nimmGeld)}. Warte auf Antwort.</p>
          <button type="button" onClick={() => schicke({ a: "handelZurueck", id: h.id })} className="font-semibold underline underline-offset-4">Zurückziehen</button>
        </div>
      ))}
    </div>
  );
}

/** Formular für ein Angebot. Mit `gegen` als Gegenangebot vorausgefüllt (Seiten getauscht); beim Abschicken wird das alte Angebot abgelehnt. */
function HandelAnbieten({ stand, uid, schicke, gegen, onFertig }: { stand: GStand; uid: string; schicke: (a: GAktion) => void; gegen?: Handel | null; onFertig?: () => void }) {
  const andere = stand.spieler.filter((p) => p.uid !== uid && !p.pleite);
  const [an, setAn] = useState<string>(gegen?.von ?? "");
  const [gib, setGib] = useState<number[]>(gegen?.nimmFelder ?? []);
  const [nimm, setNimm] = useState<number[]>(gegen?.gibFelder ?? []);
  const [gibGeld, setGibGeld] = useState(gegen?.nimmGeld ? String(gegen.nimmGeld) : "");
  const [nimmGeld, setNimmGeld] = useState(gegen?.gibGeld ? String(gegen.gibGeld) : "");
  const [offen, setOffen] = useState(!!gegen);
  const partner = andere.find((p) => p.uid === an) ?? andere[0];
  const handelbar = (u: string) => besitzVon(stand, u).filter((f) => !bebautImUmfeld(stand, f)).sort((a, b) => a - b);
  const ich = stand.spieler.find((p) => p.uid === uid)!;
  if (!andere.length) return null;
  const mein = handelbar(uid);
  const sein = partner ? handelbar(partner.uid) : [];
  const umschalten = (l: number[], f: number) => (l.includes(f) ? l.filter((x) => x !== f) : [...l, f]);
  const liste = (felder: number[], gewaehlt: number[], setzen: (l: number[]) => void) => felder.length ? (
    <ul className="grid gap-1">
      {felder.map((f) => (
        <li key={f}><label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-4 accent-[#e30009]" checked={gewaehlt.includes(f)} onChange={() => setzen(umschalten(gewaehlt, f))} />
          <span aria-hidden className="h-4 w-1" style={{ background: stand.felder[f].art === "ort" ? GRUPPEN_FARBEN[stand.felder[f].gruppe!] : "#888" }} />
          {stand.felder[f].name}
        </label></li>
      ))}
    </ul>
  ) : <p className="text-sm text-white/80">Keine handelbaren Orte. Bebaute Gruppen lassen sich nicht tauschen.</p>;
  return (
    <details open={offen} onToggle={(e) => setOffen((e.target as HTMLDetailsElement).open)} className="kante bg-white/[.06] p-3">
      <summary className="cursor-pointer font-semibold">{gegen ? `Gegenangebot an ${partner?.name}` : "Handel anbieten"}</summary>
      <form className="mt-3 grid gap-3" onSubmit={(e) => {
        e.preventDefault();
        if (!partner) return;
        if (gegen && stand.handel.some((h) => h.id === gegen.id)) schicke({ a: "handelAntwort", id: gegen.id, ja: false });
        schicke({ a: "handel", an: partner.uid, gibFelder: gib, gibGeld: Number(gibGeld) || 0, nimmFelder: nimm, nimmGeld: Number(nimmGeld) || 0 });
        setGib([]); setNimm([]); setGibGeld(""); setNimmGeld(""); setOffen(false); onFertig?.();
      }}>
        <label className="grid gap-1 text-sm font-semibold">Mit wem?
          <select value={partner?.uid ?? ""} onChange={(e) => { setAn(e.target.value); setNimm([]); }} className="h-10 border-b-2 border-white/40 bg-black px-2 text-white">
            {andere.map((p) => <option key={p.uid} value={p.uid}>{p.name}{istBot(p.uid) ? " (Bot)" : ""}</option>)}
          </select>
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid content-start gap-2">
            <p className="text-sm font-semibold">Du gibst</p>
            {liste(mein, gib, setGib)}
            <input inputMode="numeric" value={gibGeld} onChange={(e) => setGibGeld(e.target.value.replace(/\D/g, ""))} placeholder={`${G} dazu (max. ${ich.geld})`} aria-label="Geld, das du gibst" className="h-10 border-b-2 border-white/40 bg-white/10 px-2 text-white outline-none placeholder:text-white/70" />
          </div>
          <div className="grid content-start gap-2">
            <p className="text-sm font-semibold">Du bekommst von {partner?.name}</p>
            {liste(sein, nimm, setNimm)}
            <input inputMode="numeric" value={nimmGeld} onChange={(e) => setNimmGeld(e.target.value.replace(/\D/g, ""))} placeholder={`${G} dazu`} aria-label="Geld, das du bekommst" className="h-10 border-b-2 border-white/40 bg-white/10 px-2 text-white outline-none placeholder:text-white/70" />
          </div>
        </div>
        <Button disabled={!gib.length && !nimm.length || (Number(gibGeld) || 0) > ich.geld}>Angebot schicken</Button>
        <p className="text-xs text-white/80">Mindestens ein Ort muss dabei sein. Bots nehmen nur Angebote an, die sich für sie lohnen.</p>
      </form>
    </details>
  );
}

/* ---------- Warteraum und Leitung ---------- */

function Warteraum({ stand, raum, beamer }: { stand: GStand; raum: string; beamer: boolean }) {
  const orte = stand.felder.filter((f) => f.art === "ort").map((f) => f.name);
  return (
    <div className="my-auto grid gap-[3cqw] @3xl:grid-cols-[1fr_auto] @3xl:items-end">
      <div>
        <p className="breit text-[clamp(32px,6cqw,130px)] leading-[.92]">{NAME()}</p>
        <p className="mt-[1.5cqw] max-w-[70ch] text-[max(14px,1.6cqw)] font-semibold leading-snug">Auf dem Brett: {orte.slice(-6).reverse().join(", ")} und {orte.length - 6} weitere Orte.</p>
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

function Leitung({ stand, schicke, anzahl }: { stand: GStand; schicke: (a: GAktion) => void; anzahl: number }) {
  if (stand.phase !== "warten") {
    return (
      <div className="kante mt-4 flex flex-wrap items-center gap-3 bg-card p-4">
        <p className="mr-auto text-sm text-muted">Du leitest den Raum. Wer länger als 20 Sekunden weg ist, wird vom Bot vertreten, bis er zurück ist.</p>
        {stand.phase === "spiel" && (
          <Bestaetigen titel="Jetzt abrechnen" frage="Das Spiel endet sofort, es gewinnt das größte Vermögen." aktion="Abrechnen" onBestaetigt={() => schicke({ a: "abrechnen" })}
            ausloeser={(auf) => <Button size="sm" variant="outline" onClick={auf}>Jetzt abrechnen</Button>} />
        )}
        <Bestaetigen titel="Zurück zum Warteraum" frage="Die laufende Partie geht verloren." aktion="Zurück" onBestaetigt={() => schicke({ a: "neu" })}
          ausloeser={(auf) => <Button size="sm" variant={stand.phase === "ende" ? "default" : "outline"} onClick={auf}>{stand.phase === "ende" ? "Neue Partie" : "Partie abbrechen"}</Button>} />
      </div>
    );
  }
  return (
    <div className="kante mt-4 grid gap-5 bg-card p-5 md:grid-cols-2">
      <div className="grid min-w-0 content-start gap-4">
        <h2 className="breit text-xl">Einstellungen</h2>
        <div className="grid grid-cols-2 gap-3">
          <label className="grid min-w-0 gap-1 text-sm font-semibold">Spielzeit
            <select value={stand.minuten} onChange={(e) => schicke({ a: "einstellen", minuten: Number(e.target.value) })} className="h-10 w-full min-w-0 border-b-2 border-border bg-foreground/[.04] px-2">
              {[30, 45, 60, 90, 120].map((n) => <option key={n} value={n}>{n} Minuten</option>)}
              <option value={0}>bis einer übrig ist, höchstens 3 Stunden</option>
            </select>
          </label>
          <label className="grid min-w-0 gap-1 text-sm font-semibold">Startgeld
            <select value={stand.startgeld} onChange={(e) => schicke({ a: "einstellen", startgeld: Number(e.target.value) })} className="h-10 w-full min-w-0 border-b-2 border-border bg-foreground/[.04] px-2">
              {[1000, 1500, 2000].map((n) => <option key={n} value={n}>{n} {G}</option>)}
            </select>
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-semibold">Bots</span>
          <Button size="sm" variant="outline" aria-label="Einen Bot weniger" disabled={stand.bots === 0} onClick={() => schicke({ a: "einstellen", bots: stand.bots - 1 })}>−</Button>
          <span className="w-6 text-center font-semibold tabular-nums">{stand.bots}</span>
          <Button size="sm" variant="outline" aria-label="Einen Bot mehr" disabled={stand.bots >= 5} onClick={() => schicke({ a: "einstellen", bots: stand.bots + 1 })}>+</Button>
          <span className="text-xs text-muted">Bots kaufen, bauen, bieten und nehmen gute Handelsangebote an.</span>
        </div>
        {stand.bots > 0 && <StufeWahl titel="Stärke der Bots" wert={stand.botStufe ?? "mittel"} setzen={(botStufe) => schicke({ a: "einstellen", botStufe })}
          text={{ leicht: "Bots lassen Felder liegen, bauen höchstens zwei Zelte und nehmen fast jeden Handel an.", mittel: "Bots kaufen mit Reserve und bauen, sobald eine Farbe komplett ist.", schwer: "Bots kaufen und bauen mutig, schnappen dir fehlende Felder weg und bieten Geld für das letzte Feld einer Farbe." }[stand.botStufe ?? "mittel"]} />}
        <div role="radiogroup" aria-label="Aussehen" className="flex gap-2">
          {(["silvester", "klassisch"] as const).map((t) => (
            <button key={t} type="button" role="radio" aria-checked={stand.thema === t} onClick={() => schicke({ a: "einstellen", thema: t })}
              className={cn("kante kante-s px-3 py-2 text-sm font-semibold", stand.thema === t ? "bg-foreground text-background" : "bg-foreground/[.06]")}>{t === "silvester" ? "Silvester" : "Klassisch"}</button>
          ))}
        </div>
      </div>
      <div className="grid min-w-0 content-start gap-3">
        <p className="text-sm text-muted">Die Orte auf dem Brett kommen aus eurer Chronik: je öfter ihr dort wart, desto teurer. Die Reihenfolge am Tisch wird beim Start gemischt.</p>
        <Button className="h-auto min-h-10 py-2 whitespace-normal" disabled={anzahl < 1 || anzahl + stand.bots < 2} onClick={() => schicke({ a: "start" })}>
          {anzahl + stand.bots < 2 ? "Mindestens zwei Mitspieler, gern auch Bots" : `Spiel starten mit ${anzahl}${stand.bots ? ` und ${stand.bots} ${stand.bots === 1 ? "Bot" : "Bots"}` : ""}`}
        </Button>
      </div>
    </div>
  );
}
