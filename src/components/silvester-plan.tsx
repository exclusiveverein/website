import "@fontsource/metal-mania/latin-400.css";

const PLAN = [
  { tag: "Do 31.12.", punkte: [["11:00", "Anreise", "Häuser beziehen, Fass anstechen"], ["20:00", "Auslosung & Rückblick", "Teams aus zwei Töpfen, danach das Jahr 2026 in Bildern"], ["00:00", "Silvester", "Anstoßen auf 2027"]] },
  { tag: "Fr 01.01.", punkte: [["11:00", "Beerpong-Turnier", "Gruppenphase, dann K.-o.-Runde bis zum Finale"], ["16:00", "Jahreshauptversammlung", "Bericht, Entlastung, Wahlen, Zukunft des Vereins"]] },
  { tag: "Sa 02.01.", punkte: [["14:00", "Bierwanderung", "Rund 7 km um Herbstein, pünktlich los: um 16:30 Uhr wird es dunkel"]] },
  { tag: "So 03.01.", punkte: [["11:00", "Abreise", "Aufräumen, Leergut, Heimweg"]] },
];

const metal = { fontFamily: '"Metal Mania", "Archivo Variable", serif' } as const;
const chrom = "bg-[linear-gradient(180deg,#ffffff_0%,#b9b9b9_45%,#5c5c5c_52%,#e6e6e6_70%,#8a8a8a_100%)] bg-clip-text text-transparent";

/** Ablaufplan Silvester als Poster im Metal-Stil. */
export function SilvesterPlan() {
  return (
    <div className="kante relative overflow-hidden bg-[#0a0a0a] text-white">
      <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full opacity-60" preserveAspectRatio="none" viewBox="0 0 100 100">
        <defs>
          <radialGradient id="glut" cx="50%" cy="0%" r="80%"><stop offset="0" stopColor="#e30009" stopOpacity=".55" /><stop offset="1" stopColor="#e30009" stopOpacity="0" /></radialGradient>
        </defs>
        <rect width="100" height="100" fill="url(#glut)" />
        {Array.from({ length: 18 }, (_, i) => <path key={i} d={`M${i * 6} 0 L${i * 6 + 3} ${8 + (i % 3) * 4} L${i * 6 + 6} 0 Z`} fill="#000" />)}
        {Array.from({ length: 18 }, (_, i) => <path key={`u${i}`} d={`M${i * 6} 100 L${i * 6 + 3} ${92 - (i % 3) * 4} L${i * 6 + 6} 100 Z`} fill="#000" />)}
      </svg>
      <div className="relative px-6 pb-14 pt-16 text-center md:px-12">
        <p className={`text-[clamp(56px,11vw,128px)] leading-[.9] ${chrom}`} style={metal}>Silvester</p>
        <p className="mt-1 text-[#e30009] [text-shadow:0_0_18px_rgba(227,0,9,.6)]" style={{ ...metal, fontSize: "clamp(28px,5vw,52px)" }}>Herbstein 2026</p>
        <p className="mx-auto mt-3 max-w-md text-sm text-white/60">Exclusive. e.V. im CVJM-Feriendorf, 31.12.2026 bis 03.01.2027</p>
      </div>
      <ol className="relative grid gap-px border-t-2 border-[#e30009] bg-[#e30009]/40 sm:grid-cols-2 lg:grid-cols-4">
        {PLAN.map((t) => (
          <li key={t.tag} className="bg-[#0a0a0a] p-5">
            <h3 className={`text-3xl ${chrom}`} style={metal}>{t.tag}</h3>
            <ul className="mt-3 grid gap-4">
              {t.punkte.map(([zeit, was, info]) => (
                <li key={was}>
                  <p className="flex items-baseline gap-2"><span className="breit shrink-0 whitespace-nowrap tabular-nums text-[#ff3b3f]">{zeit}</span><b className="text-lg">{was}</b></p>
                  <p className="text-sm text-white/65">{info}</p>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  );
}
