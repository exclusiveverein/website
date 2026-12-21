import { BUERGERMEISTER_TEXT, ROLLEN, type Rolle } from "@/lib/werwolf";

const REIHE: Rolle[] = ["werwolf", "buerger", "seher", "hexe", "jaeger"];

/** Kurze Erklärung der Rollen und des Ablaufs, für die Regeln auf der Startseite und die Werwolf-Seite. */
export function WerwolfRollen() {
  return (
    <div className="grid gap-6">
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {REIHE.map((r) => (
          <li key={r} className="kante bg-card p-5">
            <h3 className={`breit text-xl ${r === "werwolf" ? "text-primary" : ""}`}>{ROLLEN[r].name}</h3>
            <p className="mt-1 text-sm text-muted">{ROLLEN[r].team === "wolf" ? "Team Werwölfe" : "Team Dorf"}</p>
            <p className="mt-2">{ROLLEN[r].text}</p>
          </li>
        ))}
        <li className="kante bg-card p-5">
          <h3 className="breit text-xl">Bürgermeister</h3>
          <p className="mt-1 text-sm text-muted">Amt, zusätzlich zur Rolle</p>
          <p className="mt-2">{BUERGERMEISTER_TEXT}</p>
        </li>
      </ul>
      <ol className="grid gap-2 md:grid-cols-2">
        {[
          ["Nacht", "Alle schließen die Augen. Die Spielleitung weckt nacheinander Seher, Werwölfe und Hexe."],
          ["Morgen", "Die Spielleitung verkündet, wer gestorben ist. Tote scheiden aus und reden nicht mehr mit."],
          ["Tag", "Am ersten Tag wird der Bürgermeister gewählt. Dann diskutiert das Dorf und richtet per Abstimmung eine Person hin."],
          ["Ende", "Das Dorf gewinnt, wenn alle Werwölfe tot sind. Die Werwölfe gewinnen, sobald sie mindestens so viele sind wie der Rest."],
        ].map(([t, x]) => (
          <li key={t} className="kante kante-s bg-foreground/[.05] p-4"><b className="breit">{t}</b><span className="block text-muted">{x}</span></li>
        ))}
      </ol>
    </div>
  );
}
