const PLAN: { tag: string; datum: string; punkte: [string, string][] }[] = [
  { tag: "Donnerstag", datum: "31.12.", punkte: [["11:00", "Anreise"], ["20:00", "Auslosung & Rückblick"], ["00:00", "Silvester"]] },
  { tag: "Freitag", datum: "01.01.", punkte: [["11:00", "Beerpong-Turnier"], ["15:45", "Gruppenfoto"], ["16:00", "Jahreshauptversammlung"]] },
  { tag: "Samstag", datum: "02.01.", punkte: [["14:00", "Bierwanderung"]] },
  { tag: "Sonntag", datum: "03.01.", punkte: [["11:00", "Abreise"]] },
];

/** Ablaufplan Silvester im Stil der restlichen Seite. */
export function SilvesterPlan() {
  return (
    <div className="kante overflow-hidden border border-white/10">
      <ol className="grid gap-px bg-white/10 sm:grid-cols-2 lg:grid-cols-4">
        {PLAN.map((t) => (
          <li key={t.datum} className="bg-black p-6">
            <p className="text-sm font-semibold text-[#ff3b3f]">{t.tag}</p>
            <h3 className="breit text-3xl tabular-nums">{t.datum}</h3>
            <ul className="mt-5 grid gap-3">
              {t.punkte.map(([zeit, was]) => (
                <li key={was} className="grid grid-cols-[3.5rem_1fr] items-baseline gap-2 border-t border-white/10 pt-3">
                  <span className="font-semibold tabular-nums text-white/60">{zeit}</span>
                  <span className="font-semibold hyphens-auto">{was}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  );
}
