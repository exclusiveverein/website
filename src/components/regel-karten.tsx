import { Card } from "@/components/ui/card";
import { INHALT } from "@/lib/inhalte";

type Paare = [string, string][];

/** Ablauf als nummerierte Schritte und Hausregeln daneben, Inhalte aus privat.inhalte. */
export function AblaufUndRegeln({ ablauf, regeln, bild, ablaufTitel = "So läuft es" }: { ablauf: Paare; regeln: Paare; bild?: React.ReactNode; ablaufTitel?: string }) {
  return (
    <div className="grid gap-x-4 lg:grid-cols-2">
      <Card title={ablaufTitel}>
        {bild && <div className="mb-4">{bild}</div>}
        <ol className="grid gap-3">
          {ablauf.map(([t, b], i) => (
            <li key={t} className="grid grid-cols-[2rem_1fr] gap-2">
              <span className="breit text-xl text-primary">{i + 1}</span>
              <span><b>{/[.?!]$/.test(t) ? t : `${t}.`}</b> {b}</span>
            </li>
          ))}
        </ol>
      </Card>
      <Card title="Hausregeln">
        <dl className="grid gap-3">
          {regeln.map(([t, b]) => (
            <div key={t} className="border-l-4 border-primary pl-3">
              <dt className="font-semibold">{t}</dt>
              <dd className="text-muted">{b}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  );
}

const FARBE = ["♥", "♠", "♦", "♣"];

/** Kings Cup: Ablauf, jede Karte als kleine Spielkarte, Hausregeln. */
export function KingsCup() {
  const { ablauf, karten, regeln } = INHALT.regeln.kingscup;
  return (
    <div className="grid gap-4">
      <AblaufUndRegeln ablauf={ablauf} regeln={regeln} />
      <Card title="Was jede Karte bedeutet">
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {karten.map(([wert, titel, text], i) => {
            const rot = i % 2 === 0;
            return (
              <li key={wert} className="kante kante-s grid grid-cols-[3rem_1fr] gap-3 bg-foreground/[.05] p-3">
                <span aria-hidden className={`kante kante-s grid h-16 place-items-center border-2 bg-background text-center leading-none ${rot ? "border-primary text-primary" : "border-foreground/60"}`}>
                  <span className="breit text-xl">{wert}<span className="block text-base font-normal">{FARBE[i % 4]}</span></span>
                </span>
                <span>
                  <span className="sr-only">{wert}: </span>
                  <b className="block">{titel}</b>
                  <span className="text-sm text-muted">{text}</span>
                </span>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}

/** Pyramide von vorn: 5-4-3-2-1 Karten, rechts die Schlucke je Reihe. */
function Pyramide() {
  const reihen = [5, 4, 3, 2, 1];
  const w = 34, h = 46, abstand = 8, breite = 5 * w + 4 * abstand;
  return (
    <figure className="kante bg-foreground/[.04] p-3 sm:p-4">
      <svg viewBox={`-4 0 ${breite + 124} ${5 * (h + abstand)}`} role="img" aria-label="Pyramide aus 15 Karten: unten 5, oben eine" className="h-auto w-full max-w-sm text-foreground">
        {reihen.map((n, r) => {
          const y = (4 - r) * (h + abstand), x0 = (breite - (n * w + (n - 1) * abstand)) / 2;
          return (
            <g key={r}>
              {Array.from({ length: n }, (_, i) => (
                <rect key={i} x={x0 + i * (w + abstand)} y={y + 2} width={w} height={h - 4} rx="3" fill="none" stroke={r === 4 ? "#d40000" : "currentColor"} strokeWidth="2.5" strokeOpacity={r === 4 ? 1 : 0.6} />
              ))}
              <text x={breite + 18} y={y + h / 2 + 5} fontSize="15" fontWeight="700" fill="currentColor">{r + 1} {r === 0 ? "Schluck" : "Schlucke"}</text>
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-2 text-sm text-muted">Aufgedeckt wird von unten nach oben. Je höher die Reihe, desto mehr Schlucke darfst du verteilen.</figcaption>
    </figure>
  );
}

export function Busfahren() {
  const { ablauf, regeln } = INHALT.regeln.busfahren;
  return <AblaufUndRegeln ablauf={ablauf} regeln={regeln} bild={<Pyramide />} ablaufTitel="Drei Teile: Fragen, Pyramide, Bus" />;
}
