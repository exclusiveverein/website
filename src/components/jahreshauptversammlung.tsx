
import type { Jhv } from "@/lib/inhalte";

/** Jahreshauptversammlung im schwarzen Bereich der Treffen-Seite: vorher Einladung, mit `ergebnisse` die Beschlüsse. */
export function Jahreshauptversammlung({ jhv }: { jhv: Jhv }) {
  const ergebnisse = jhv.ergebnisse?.filter(Boolean) ?? [];
  const vorbei = ergebnisse.length > 0;
  return (
    <div className="kante grid gap-8 border border-white/10 bg-black p-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] md:p-8">
      <div>
        <p className="text-sm font-semibold text-[#ff3b3f]">{vorbei ? "Ergebnisse" : "Einladung"}</p>
        <h2 className="breit mt-1 text-[clamp(28px,4.5vw,44px)] hyphens-auto">Jahres&shy;haupt&shy;versammlung</h2>
        <dl className="mt-5 grid grid-cols-[5rem_1fr] gap-x-3 gap-y-2">
          <dt className="text-white/60">Wann</dt><dd className="font-semibold">{jhv.wann}</dd>
          <dt className="text-white/60">Wo</dt><dd className="font-semibold">{jhv.wo}</dd>
          {!vorbei && <><dt className="text-white/60">Wer</dt><dd className="font-semibold">{jhv.wer}</dd></>}
        </dl>
        {vorbei ? (
          <ul className="mt-5 grid gap-3">
            {ergebnisse.map((e) => (
              <li key={e} className="grid grid-cols-[1rem_1fr] items-baseline gap-2 text-lg font-semibold">
                <span aria-hidden className="size-2 translate-y-[-2px] rotate-45 bg-[#ff3b3f]" />{e}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-5 text-white/75">
            Anträge und Kandidaturen bitte bis {jhv.frist} per Mail an{" "}
            <a className="font-semibold text-white underline underline-offset-4" href="mailto:exclusive.verein@gmail.com">exclusive.verein@gmail.com</a>.
          </p>
        )}
        <a href="#unterlagen" className="kante kante-s mt-5 inline-block bg-white px-5 py-3 font-semibold text-black">Zu den Vereinsunterlagen</a>
      </div>
      <div>
        <h3 className="font-semibold text-white/60">Tagesordnung</h3>
        <ol className="mt-3 grid gap-px">
          {jhv.tagesordnung.map((punkt, i) => (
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
