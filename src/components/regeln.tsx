import { BeerpongBombe, BeerpongBounce, BeerpongTisch } from "@/components/illustrationen";
import { Card } from "@/components/ui/card";
import { INHALT } from "@/lib/inhalte";

export function Regeln() {
  const { ablauf: ABLAUF, regeln: REGELN } = INHALT.regeln.beerpong;
  return (
    <div className="grid gap-x-4 lg:grid-cols-2">
      <div>
        <Card title="So läuft ein Spiel">
          <div className="mb-4"><BeerpongTisch /></div>
          <ol className="grid gap-3">
            {ABLAUF.map(([t, b], i) => (
              <li key={t} className="grid grid-cols-[2rem_1fr] gap-2">
                <span className="breit text-xl text-primary">{i + 1}</span>
                <span><b>{t}.</b> {b}</span>
              </li>
            ))}
          </ol>
        </Card>
        <Card title="Wertung">
          <h3 className="font-semibold">Ergebnis eintragen</h3>
          <p className="mt-1">Eingetragen werden der Sieger und die <b>Restbecher</b>: wie viele Becher auf der Seite des Siegers noch stehen, also was der Verlierer nicht getroffen hat. Ein Unentschieden gibt es nicht.</p>
          <h3 className="mt-4 font-semibold">Gruppenphase</h3>
          <p className="mt-1">Jeder spielt einmal gegen jeden in seiner Gruppe. Es gibt keine Punkte, gezählt werden Siege. Die Tabelle ordnet nach:</p>
          <ol className="mt-2 grid gap-1 pl-5 [list-style:decimal]">
            <li>Anzahl Siege</li>
            <li>Restbecher-Bilanz: bei Siegen gutgeschrieben, bei Niederlagen abgezogen</li>
            <li>Getroffene Becher insgesamt</li>
            <li>Los, falls immer noch alles gleich ist</li>
          </ol>
          <p className="mt-2 text-muted">Beispiel: Gewinnt ein Team mit 6 Restbechern, bekommt es +6, der Gegner −6.</p>
          <h3 className="mt-4 font-semibold">K.-o.-Runde</h3>
          <p className="mt-1">Die Besten jeder Gruppe kommen weiter (in der Tabelle markiert). Bei mehreren Gruppen trifft ein Gruppenerster auf einen Zweiten einer anderen Gruppe, bei einer Gruppe spielt 1 gegen 4 und 2 gegen 3. Der Turnierbaum entsteht automatisch nach dem letzten Gruppenspiel. Wer gewinnt, kommt weiter. Die Verlierer der Halbfinals spielen um Platz 3.</p>
        </Card>
      </div>
      <Card title="Hausregeln">
        <dl className="grid gap-3">
          {REGELN.map(([t, b]) => (
            <div key={t} className="border-l-4 border-primary pl-3">
              <dt className="font-semibold">{t}</dt>
              <dd className="text-muted">{b}</dd>
              {t === "Bounce" && <div className="mt-2 max-w-xs"><BeerpongBounce /></div>}
              {t === "Bombe" && <div className="mt-2 max-w-xs"><BeerpongBombe /></div>}
            </div>
          ))}
        </dl>
      </Card>
    </div>
  );
}
