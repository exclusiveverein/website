import Link from "next/link";

const TAGESORDNUNG = [
  "Eröffnung und Wahl einer Versammlungsleitung",
  "Wahl einer Protokollführung",
  "Prüfung der Beschlussfähigkeit",
  "Bericht des Schatzmeisters",
  "Entlastung des Vorstandes",
  "Wahl des Vorstandes",
  "Wahl der Kassenwartin / des Kassenwarts",
  "Ausblick auf das Jahr 2027",
  "Anträge",
  "Verschiedenes",
];

/** Einladung zur Jahreshauptversammlung im schwarzen Silvester-Bereich. */
export function Jahreshauptversammlung() {
  return (
    <div className="kante grid gap-8 border border-white/10 bg-black p-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] md:p-8">
      <div>
        <p className="text-sm font-semibold text-[#ff3b3f]">Einladung</p>
        <h2 className="breit mt-1 text-[clamp(28px,4.5vw,44px)] hyphens-auto">Jahres&shy;haupt&shy;versammlung</h2>
        <dl className="mt-5 grid grid-cols-[5rem_1fr] gap-x-3 gap-y-2">
          <dt className="text-white/60">Wann</dt><dd className="font-semibold">Freitag, 01.01.2027, 16:00 Uhr</dd>
          <dt className="text-white/60">Wo</dt><dd className="font-semibold">CVJM-Feriendorf Herbstein</dd>
          <dt className="text-white/60">Wer</dt><dd className="font-semibold">Alle Mitglieder und alle, die es werden wollen</dd>
        </dl>
        <p className="mt-5 text-white/75">
          Anträge und Kandidaturen bitte bis 23.12.2026 per Mail an{" "}
          <a className="font-semibold text-white underline underline-offset-4" href="mailto:exclusive.verein@gmail.com">exclusive.verein@gmail.com</a>.
        </p>
        <Link href="/intern" className="kante kante-s mt-5 inline-block bg-white px-5 py-3 font-semibold text-black">Unterlagen im Mitgliederbereich</Link>
      </div>
      <div>
        <h3 className="font-semibold text-white/60">Tagesordnung</h3>
        <ol className="mt-3 grid gap-px">
          {TAGESORDNUNG.map((punkt, i) => (
            <li key={punkt} className="grid grid-cols-[2.5rem_1fr] items-baseline gap-2 border-t border-white/10 py-2">
              <span className="font-semibold tabular-nums text-[#ff3b3f]">{String(i + 1).padStart(2, "0")}</span>
              <span className="font-semibold">{punkt}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
