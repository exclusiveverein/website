import { BeerpongBombe, BeerpongBounce, BeerpongTisch } from "@/components/illustrationen";
import { Card } from "@/components/ui/card";

const ABLAUF = [
  ["Aufbau", "Jedes Team stellt 10 Becher als Dreieck (4-3-2-1) an seine Tischkante, Spitze zur Mitte. Alle Becher sind mit Wasser gefüllt."],
  ["Wer beginnt", "Ein Spieler pro Team wirft gleichzeitig mit Blickkontakt. Wer trifft, beginnt. Trifft keiner oder beide, wird wiederholt."],
  ["Werfen", "Pro Zug wirft jeder Spieler des Teams einmal. Bei einem Treffer kommt der Becher vom Tisch, und jeder im getroffenen Team trinkt einen Schluck aus seinem eigenen Getränk."],
  ["Gewinnen", "Wer zuerst alle 10 Becher des Gegners trifft, gewinnt. Ein Unentschieden gibt es nicht."],
];

const REGELN = [
  ["Ellbogen", "Der Ellbogen bleibt beim Wurf hinter der Tischkante. Sonst zählt der Treffer nicht und der Wurf ist weg."],
  ["Beide treffen", "Treffen beide Spieler eines Teams im selben Zug, gibt es die Bälle zurück und das Team wirft noch einmal."],
  ["Bounce", "Ein aufgesetzter Ball zählt zwei Becher (der getroffene plus einer nach Wahl des Werfers). Das verteidigende Team darf aufgesetzte Bälle abwehren."],
  ["Trickwurf", "Rollt der Ball zurück und das werfende Team sammelt ihn auf der eigenen Tischhälfte auf, darf es noch einmal werfen, aber nur mit einem Trickwurf, zum Beispiel hinter dem Rücken oder unter dem Bein. Mit der schwachen Hand zu werfen gilt nicht als Trick."],
  ["Kein Rauspusten", "Dreht sich ein Ball im Becher, darf er nicht herausgepustet oder herausgefingert werden. Was im Becher landet, zählt."],
  ["Bombe", "Treffen beide Spieler im selben Zug denselben Becher, ist das eine Bombe: Der Becher und alle Becher, die ihn direkt berühren, kommen vom Tisch."],
  ["Umstellen", "Jedes Team darf zweimal pro Spiel seine Becher neu formieren lassen, nur zu Beginn des eigenen Zugs. Bei 6, 3 und 1 übrigen Bechern wird die Form automatisch nachgerückt."],
  ["Umgefallene Becher", "Wer einen eigenen Becher umstößt, verliert ihn. Er gilt als getroffen."],
  ["Nachwurf", "Verliert ein Team den letzten Becher, darf es sofort mit beiden Spielern nachwerfen. Trifft es dabei ebenfalls alle restlichen Becher der anderen Seite, zählen Wurf und Nachwurf nicht: Die Becher kommen auf beiden Seiten zurück, und der entscheidende Wurf wird wiederholt."],
  ["Eigenes Getränk", "In den Bechern ist nur Wasser. Getrunken wird aus dem eigenen Getränk, egal ob Bier, Mische oder Limo. Ein Schluck heißt ein angemessener Schluck, nicht nippen. Am Ende des Spiels muss das Getränk leer sein."],
  ["Aufholen", "Der Verlierer holt für jeden Becher, der auf der Gewinnerseite noch steht, einen Schluck nach, und zwar aus einem neuen Getränk."],
  ["Ohne Alkohol", "Wer nichts Alkoholisches trinkt, spielt ganz normal mit. Ab seinem 4. Schluck im Spiel wirft er dafür mit der schwachen Hand."],
  ["Streitfall", "Die Turnierleitung entscheidet sofort. Danach wird weitergespielt."],
];

export function Regeln() {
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
