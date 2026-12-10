import type { Ablauftag } from "@/lib/inhalte";

/** Ablaufplan eines Treffens (Tage nebeneinander). Essen (`essen`, z. B. „Abendessen: Chili“) steht ohne Uhrzeit unter den Punkten. */
export function Ablauf({ tage }: { tage: Ablauftag[] }) {
  return (
    <div className="kante overflow-hidden border border-white/10">
      <ol className={`grid gap-px bg-white/10 sm:grid-cols-2 ${tage.length >= 4 ? "lg:grid-cols-4" : tage.length === 3 ? "lg:grid-cols-3" : ""}`}>
        {tage.map((t) => (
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
            {!!t.essen?.length && (
              <ul className="mt-4 grid gap-1 border-t-2 border-[#ff3b3f]/60 pt-3">
                {t.essen.map((e) => {
                  const [art, was] = e.includes(":") ? [e.slice(0, e.indexOf(":")), e.slice(e.indexOf(":") + 1).trim()] : ["Essen", e];
                  return (
                    <li key={e}>
                      <span className="block text-sm font-semibold text-[#ff3b3f]">{art}</span>
                      <span className="font-semibold">{was}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
