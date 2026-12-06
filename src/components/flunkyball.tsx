import { FlunkyFeld } from "@/components/illustrationen";

/** Flunkyball-Regeln für den One-Pager. */
const ABLAUF: [string, string][] = [
  ["Aufbau", "Zwei Teams stehen sich hinter ihrer Linie gegenüber, etwa zehn Meter Abstand. In der Mitte steht die Zielflasche, zur Hälfte mit Wasser gefüllt. Jeder hat ein volles Bier vor sich auf dem Boden."],
  ["Werfen", "Die Teams werfen abwechselnd mit dem Ball auf die Zielflasche, jeder Spieler ist der Reihe nach dran."],
  ["Treffer", "Fällt die Flasche um, darf das werfende Team trinken. Das andere Team holt den Ball, stellt die Flasche wieder auf und läuft hinter die eigene Linie zurück. Dann ruft es „Stopp“ und das Trinken ist vorbei."],
  ["Fertig", "Wer sein Bier leer hat, meldet sich und dreht die Dose oder Flasche zur Kontrolle um. Es gewinnt das Team, bei dem zuerst alle ausgetrunken haben."],
];
const STRAFEN: [string, string][] = [
  ["Fehlstart", "Wer ohne Treffer oder nach „Stopp“ noch trinkt, bekommt einen Strafschluck."],
  ["Bier umgestoßen", "Wer sein eigenes Bier umwirft, trinkt es nicht weiter, sondern bekommt ein neues."],
  ["Nicht leer", "Ist bei der Kontrolle noch etwas drin, geht es mit einem neuen Bier weiter."],
  ["Streitfall", "Entscheiden die beiden Teamkapitäne, sonst der Vorstand."],
];

function Liste({ titel, punkte }: { titel: string; punkte: [string, string][] }) {
  return (
    <div className="kante bg-card p-5">
      <h3 className="breit text-xl">{titel}</h3>
      <dl className="mt-3">
        {punkte.map(([k, v]) => (
          <div key={k} className="border-t border-border py-2.5">
            <dt className="font-semibold">{k}</dt>
            <dd className="text-muted">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function Flunkyball() {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="mx-auto w-full max-w-3xl md:col-span-2"><FlunkyFeld /></div>
      <Liste titel="So wird gespielt" punkte={ABLAUF} />
      <Liste titel="Strafen" punkte={STRAFEN} />
    </div>
  );
}
