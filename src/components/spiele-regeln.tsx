"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Flunkyball } from "@/components/flunkyball";
import { RageCage } from "@/components/rage-cage";
import { Regeln } from "@/components/regeln";
import { AblaufUndRegeln, Busfahren, KingsCup } from "@/components/regel-karten";
import { INHALT, spielName } from "@/lib/inhalte";
import { SPIELE as AUTOMATEN } from "@/lib/spielhalle";
import { WerwolfRollen } from "@/components/werwolf/rollen";
import { cn } from "@/lib/utils";

const SPIELE = {
  flunkyball: { name: "Flunkyball", text: <>Unser Klassiker beim Camping und im Herbst. Turniere mit Auslosung und Ergebnissen gibt es bei den <Link href="/turniere" className="font-semibold text-primary underline underline-offset-4">Turnieren</Link>, die Sieger <a href="#sieger" className="font-semibold text-primary underline underline-offset-4">bei den ewigen Siegern</a>.</> },
  beerpong: { name: "Beerpong", text: <>So spielen wir an Silvester. Auslosung, Spielplan und Ergebnisse gibt es bei den <Link href="/turniere" className="font-semibold text-primary underline underline-offset-4">Turnieren</Link>.</> },
  ragecage: { name: "Rage Cage", text: <>Schnell, laut und für alle gleichzeitig. Kein Turnier, sondern eine Runde für zwischendurch.</> },
  werwolf: { name: "Werwolf", text: <>Für den Abend in großer Runde. Mit Spielleitung oder automatisch über die Handys, der Beamer zeigt Tag und Nacht: <Link href="/werwolf" className="font-semibold text-primary underline underline-offset-4">Werwolf spielen</Link>.</> },
  montagsmaler: { name: "Montagsmaler", text: <>Eine Person malt am Handy, alle anderen raten, der Beamer zeigt die Tafel live: <Link href="/montagsmaler" className="font-semibold text-primary underline underline-offset-4">Montagsmaler spielen</Link>.</> },
  werbinich: { name: "Wer bin ich", text: <>Jeder bekommt einen Zettel, den alle sehen außer einem selbst. Läuft am Handy, auch wenn nicht alle am selben Ort sind: <Link href="/wer-bin-ich" className="font-semibold text-primary underline underline-offset-4">Wer bin ich spielen</Link>.</> },
  stadtlandfluss: { name: "Stadt Land Fluss", text: <>Der Klassiker mit eigenen Kategorien. Das Spiel prüft vor und zählt die Punkte, ihr könnt Antworten ablehnen, Bots spielen auf Wunsch mit: <Link href="/stadt-land-fluss" className="font-semibold text-primary underline underline-offset-4">Stadt Land Fluss spielen</Link>.</> },
  decknamen: { name: "Decknamen", text: <>Zwei Teams, 25 Wörter und ein Hinweis aus einem Wort: Wer den geheimen Plan kennt, lotst sein Team zu den eigenen Wörtern. Den Plan sieht nur die Datenbank und wer die Hinweise gibt: <SpielLink href="/decknamen" id="decknamen" eigen="Decknamen" />.</> },
  kneipentour: { name: "Kneipentour", text: <>Würfeln, über das Brett ziehen, Gulden sammeln und goldene Fässer kaufen. Nach jeder Runde spielen alle gleichzeitig ein Minispiel am Handy, Bots auf Wunsch: <SpielLink href="/kneipentour" id="kneipentour" eigen="Kneipentour" />.</> },
  gildenland: { name: "Gildenland", text: <>Unser Kauf-und-Bau-Spiel mit den Orten eurer Treffen: würfeln, kaufen, Zelte bauen, handeln und versteigern, Bots auf Wunsch: <SpielLink href="/gildenland" id="gildenland" eigen="Gildenland" />.</> },
  fassdieb: { name: "Bierdieb", text: <>Das letzte Bier ist weg: Wer aus dem Verein hat es heimlich getrunken, womit aufgemacht und wo? Mit Dorfkarte und Würfel oder schnell mit freier Ortswahl, Bots auf Wunsch. Lösung und Karten kennt nur die Datenbank: <SpielLink href="/fassdieb" id="fassdieb" eigen="Bierdieb" />.</> },
  glueckskiste: { name: "Glückskiste", text: <>Kronkorken sammeln und Kisten öffnen, nur zum Spaß. Jeden Tag gibt es neue Kronkorken, die Spielhalle bringt Nachschub, der Hauptgewinn ist legendär: <SpielLink href="/glueckskiste" id="glueckskiste" eigen="Glückskiste" />.</> },
  spielhalle: { name: "Spielhalle", text: <>Sechs Automaten für zwischendurch, jeder in drei Stufen und mit Bestenliste des Vereins: <Link href="/spielhalle" className="font-semibold text-primary underline underline-offset-4">Zur Spielhalle</Link>.</> },
  kingscup: { name: "Kings Cup", text: <>Kartenspiel für den Tisch. Ihr braucht ein Kartenspiel mit 52 Karten und einen großen Becher.</> },
  busfahren: { name: "Busfahren", text: <>Kartenspiel in drei Teilen: vier Fragen, die Pyramide und am Ende die Busfahrt für den, der die meisten Karten übrig hat. Wer austeilt, bestimmt den Multiplikator.</> },
} as const;
type Spiel = keyof typeof SPIELE;

/** Link „<Name> spielen“ mit dem bekannten Namen aus der Datenbank. */
function SpielLink({ href, id, eigen }: { href: string; id: string; eigen: string }) {
  return <Link href={href} className="font-semibold text-primary underline underline-offset-4">{spielName(id, eigen)} spielen</Link>;
}

/** Spiele nach Art: am Tisch mit Bier, große Runde mit Beamer, Brettspiele am Handy, kurz zwischendurch. */
const ZEILEN: [string, string, Spiel[]][] = [
  ["Trinkspiele", "Am Tisch und draußen", ["flunkyball", "beerpong", "ragecage", "kingscup", "busfahren"]],
  ["Partyspiele", "Große Runde, gern mit Beamer", ["werwolf", "montagsmaler", "werbinich", "stadtlandfluss", "decknamen"]],
  ["Brettspiele", "Am Handy, auch mit Bots", ["gildenland", "kneipentour", "fassdieb"]],
  ["Zwischendurch", "Allein, mit Bestenliste", ["spielhalle", "glueckskiste"]],
];

/** Regeln aller Spiele an einer Stelle: oben das Spiel wählen, darunter die Regeln. #regeln-beerpong usw. öffnet direkt das Spiel. */
export function SpieleRegeln() {
  const [spiel, setSpiel] = useState<Spiel>("flunkyball");
  useEffect(() => {
    const ausHash = () => { const h = location.hash.replace("#regeln-", ""); if (h in SPIELE) { setSpiel(h as Spiel); document.getElementById("regeln")?.scrollIntoView(); } };
    const t = setTimeout(ausHash, 0);
    const zeigen = (e: Event) => { const k = (e as CustomEvent<string>).detail; if (k in SPIELE) setSpiel(k as Spiel); };
    window.addEventListener("hashchange", ausHash);
    window.addEventListener("regeln-zeigen", zeigen);
    return () => { clearTimeout(t); window.removeEventListener("hashchange", ausHash); window.removeEventListener("regeln-zeigen", zeigen); };
  }, []);
  const namen = ZEILEN.flatMap(([, , l]) => l);
  return (
    <div>
      <div role="tablist" aria-label="Spiel wählen" className="grid gap-5 sm:grid-cols-2 sm:gap-x-8 sm:gap-y-6 lg:grid-cols-4"
        onKeyDown={(e) => {
          const i = namen.indexOf(spiel);
          if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
            const n = namen[(i + (e.key === "ArrowRight" ? 1 : namen.length - 1)) % namen.length];
            setSpiel(n); document.getElementById(`tab-${n}`)?.focus();
          }
        }}>
        {ZEILEN.map(([titel, hinweis, liste]) => (
          <div key={titel} role="presentation" className="sm:border-l-2 sm:border-border sm:pl-4">
            <p role="presentation" className="mb-2 flex flex-wrap items-baseline gap-x-2">
              <span className="breit text-base">{titel}</span>
              <span className="text-xs text-muted">{hinweis}</span>
            </p>
            <div role="presentation" className="grid grid-cols-2 gap-1 sm:grid-cols-1 sm:gap-0.5">
              {liste.map((k) => (
                <button key={k} id={`tab-${k}`} role="tab" type="button" aria-selected={spiel === k} aria-controls="spiel-regeln" tabIndex={spiel === k ? 0 : -1} onClick={() => setSpiel(k)}
                  className={cn("breit kante kante-s flex w-full items-center justify-center gap-2 px-1 py-2.5 text-sm leading-tight transition-colors sm:justify-start sm:bg-transparent sm:px-0 sm:py-1 sm:text-left sm:text-lg sm:[clip-path:none]",
                    spiel === k ? "max-sm:bg-linear-to-r max-sm:from-[#7a0006] max-sm:to-[#e30009] text-white sm:text-primary" : "bg-foreground/[.07] text-foreground/60 hover:text-foreground")}>
                  <span aria-hidden className={cn("hidden size-2 shrink-0 rotate-45 sm:block", spiel === k ? "bg-primary" : "bg-foreground/20")} />
                  {spielName(k, SPIELE[k].name)}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="mb-8 mt-4 max-w-prose text-muted">{SPIELE[spiel].text}</p>
      <div id="spiel-regeln" role="tabpanel" aria-labelledby={`tab-${spiel}`}>
        {spiel === "flunkyball" ? <Flunkyball /> : spiel === "beerpong" ? <Regeln /> : spiel === "werwolf" ? <WerwolfRollen />
          : spiel === "montagsmaler" ? <AblaufUndRegeln {...INHALT.regeln.montagsmaler} />
          : spiel === "werbinich" ? <AblaufUndRegeln {...INHALT.regeln.werbinich} />
          : spiel === "stadtlandfluss" ? <AblaufUndRegeln {...INHALT.regeln.stadtlandfluss} />
          : spiel === "gildenland" ? <AblaufUndRegeln {...INHALT.regeln.gildenland} />
          : spiel === "decknamen" ? <AblaufUndRegeln {...INHALT.regeln.decknamen} />
          : spiel === "kneipentour" ? <AblaufUndRegeln {...INHALT.regeln.kneipentour} />
          : spiel === "fassdieb" ? <AblaufUndRegeln {...INHALT.regeln.fassdieb} />
          : spiel === "glueckskiste" ? <AblaufUndRegeln {...INHALT.regeln.glueckskiste} />
          : spiel === "spielhalle" ? <SpielhalleUebersicht />
          : spiel === "kingscup" ? <KingsCup /> : spiel === "busfahren" ? <Busfahren /> : <RageCage />}
      </div>
    </div>
  );
}

/** Die Automaten der Spielhalle mit Steuerung, jeweils mit Link. */
function SpielhalleUebersicht() {
  return (
    <>
      <p className="mb-3 max-w-prose text-sm text-muted">Jeder Automat hat drei Stufen: Leicht, Mittel und Schwer. Die Bestenliste zählt jede Stufe für sich.</p>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {AUTOMATEN.map((d) => (
          <li key={d.id} className="kante bg-card p-4">
            <Link href={`/spielhalle?spiel=${d.id}`} className="breit text-lg hover:underline hover:underline-offset-4">{spielName(d.id, d.name)}</Link>
            <p className="mt-1 text-sm text-muted">{d.text}</p>
            <p className="mt-2 text-xs text-muted">{d.steuerung}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
