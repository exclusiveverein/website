import "@fontsource/metal-mania/latin-400.css";

const PLAN: { tag: string; punkte: [string, string][] }[] = [
  { tag: "Do 31.12.", punkte: [["11:00", "Anreise"], ["20:00", "Auslosung & Rückblick"], ["00:00", "Silvester"]] },
  { tag: "Fr 01.01.", punkte: [["11:00", "Beerpong-Turnier"], ["16:00", "Jahreshauptversammlung"]] },
  { tag: "Sa 02.01.", punkte: [["14:00", "Bierwanderung"]] },
  { tag: "So 03.01.", punkte: [["11:00", "Abreise"]] },
];

const metal = { fontFamily: '"Metal Mania", "Archivo Variable", serif' } as const;
const chrom = "bg-[linear-gradient(180deg,#ffffff_0%,#f1f1f1_30%,#9a9a9a_48%,#4a4a4a_50%,#c9c9c9_62%,#ffffff_80%,#a8a8a8_100%)] bg-clip-text text-transparent";
const kontur = { filter: "drop-shadow(0 2px 0 #000) drop-shadow(0 0 1px #000) drop-shadow(0 6px 18px rgba(0,0,0,.8))" } as const;

/** Ablaufplan Silvester als Poster im Metal-Stil. */
export function SilvesterPlan() {
  return (
    <div className="kante relative overflow-hidden bg-[#0a0a0a] text-white">
      <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" preserveAspectRatio="none" viewBox="0 0 100 100">
        <defs>
          <radialGradient id="glut" cx="50%" cy="38%" r="65%"><stop offset="0" stopColor="#c00008" stopOpacity=".55" /><stop offset=".55" stopColor="#5a0004" stopOpacity=".35" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
          <filter id="korn"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch" /><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .08 0" /></filter>
        </defs>
        <rect width="100" height="100" fill="url(#glut)" />
        <rect width="100" height="100" filter="url(#korn)" />
      </svg>
      {/* Diagonalen wie im Logo */}
      <svg aria-hidden className="pointer-events-none absolute left-0 top-0 h-40 w-40 opacity-70" viewBox="0 0 100 100"><path d="M0 0h46L0 46z" fill="#000" /><path d="M0 58 58 0h10L0 68z" fill="#e30009" /></svg>
      <svg aria-hidden className="pointer-events-none absolute right-0 top-0 h-40 w-40 -scale-x-100 opacity-70" viewBox="0 0 100 100"><path d="M0 0h46L0 46z" fill="#000" /><path d="M0 58 58 0h10L0 68z" fill="#e30009" /></svg>
      <div className="relative px-6 pb-14 pt-16 text-center md:px-12">
        <p className={`text-[clamp(60px,12vw,140px)] leading-[.9] tracking-wide ${chrom}`} style={{ ...metal, ...kontur }}>Silvester</p>
        <div className="mx-auto mt-4 flex max-w-xl items-center gap-4">
          <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#e30009]" />
          <p className="text-[#ff2a2a] [text-shadow:0_0_2px_#000,0_0_22px_rgba(227,0,9,.75)]" style={{ ...metal, fontSize: "clamp(26px,4.6vw,48px)" }}>Herbstein 2026</p>
          <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#e30009]" />
        </div>
        <p className="mx-auto mt-4 max-w-md text-sm tracking-wide text-white/55">Exclusive. e.V. · CVJM-Feriendorf · 31.12.2026 bis 03.01.2027</p>
      </div>
      <ol className="relative grid gap-px border-t-2 border-[#e30009] bg-[#e30009]/40 sm:grid-cols-2 lg:grid-cols-4">
        {PLAN.map((t) => (
          <li key={t.tag} className="bg-[#0a0a0a] p-5">
            <h3 className={`text-3xl ${chrom}`} style={{ ...metal, ...kontur }}>{t.tag}</h3>
            <ul className="mt-4 grid gap-3">
              {t.punkte.map(([zeit, was]) => (
                <li key={was} className="flex items-baseline gap-3">
                  <span className="breit shrink-0 whitespace-nowrap tabular-nums text-[#ff3b3f]">{zeit}</span><b className="text-lg">{was}</b>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  );
}
