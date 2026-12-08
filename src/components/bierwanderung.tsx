import { INHALT } from "@/lib/inhalte";

// Bierwanderung als Kunstkarte (nicht maßstabsgetreu). Stationen und Texte liegen in privat.inhalte.

function Becher({ x, y, n }: { x: number; y: number; n: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-13 -16 h22 l-3 30 h-16 z" fill="#e30009" stroke="#000" strokeWidth="2" />
      <path d="M9 -10 h5 a5 5 0 0 1 0 14 h-6" fill="none" stroke="#e30009" strokeWidth="3" />
      <path d="M-15 -16 q4 -8 9 -3 q4 -6 9 0 q5 -5 9 3 z" fill="#fff" stroke="#000" strokeWidth="1.5" />
      <text y="9" textAnchor="middle" fontSize="14" fontWeight="800" fill="#fff" style={{ fontStretch: "125%" }}>{n}</text>
    </g>
  );
}

export function Bierwanderung() {
  const STOPPS = INHALT.wanderung.stopps;
  if (!STOPPS.length) return null;
  const p = [...STOPPS, STOPPS[0]];
  let weg = `M${p[0].x} ${p[0].y}`;
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 + (i % 2 ? -40 : 40);
    weg += ` Q${mx} ${my} ${b.x} ${b.y}`;
  }
  return (
    <div className="kante overflow-hidden border border-white/15 bg-black text-white">
      <div className="grid gap-6 p-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
        <div>
          <h3 className="breit text-3xl">{INHALT.wanderung.titel}</h3>
          <p className="mt-2 max-w-xl text-white/75">{INHALT.wanderung.text}</p>
        </div>
        <dl className="grid grid-cols-3 gap-4 text-sm">
          {INHALT.wanderung.kennzahlen.map(([a, b]) => <div key={a}><dt className="text-white/60">{a}</dt><dd className="breit whitespace-nowrap text-base sm:text-xl">{b}</dd></div>)}
        </dl>
      </div>
      <svg viewBox="0 0 1000 330" role="img" aria-label="Kunstkarte der Rundwanderung mit sieben Stationen" className="hidden w-full sm:block">
        <defs>
          <pattern id="hoehen" width="60" height="60" patternUnits="userSpaceOnUse">
            <path d="M0 30 q15 -14 30 0 t30 0" fill="none" stroke="#ffffff" strokeOpacity=".07" strokeWidth="1.5" />
          </pattern>
        </defs>
        <rect width="1000" height="330" fill="url(#hoehen)" />
        {[[380, 165, 150, 70], [380, 165, 105, 46], [380, 165, 60, 24]].map(([cx, cy, rx, ry], i) => <ellipse key={i} cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke="#fff" strokeOpacity=".12" />)}
        <text x="380" y="170" textAnchor="middle" fontSize="13" fill="#fff" fillOpacity=".4">Wald und Basalt</text>
        <path d={weg} fill="none" stroke="#7a0006" strokeWidth="10" strokeLinecap="round" />
        <path d={weg} fill="none" stroke="#e30009" strokeWidth="3" strokeDasharray="2 10" strokeLinecap="round" />
        {STOPPS.map((s, i) => i < STOPPS.length - 1 && (
          <g key={s.name}>
            <Becher x={s.x} y={s.y} n={i + 1} />
            <text x={s.x} y={s.y + (s.y < 160 ? -26 : 36)} textAnchor="middle" fontSize="15" fontWeight="700" fill="#fff">{s.name}</text>
          </g>
        ))}
        <text x="985" y="320" textAnchor="end" fontSize="12" fill="#fff" fillOpacity=".45">nicht maßstabsgetreu</text>
      </svg>
      <ol className="grid gap-px bg-white/10 sm:grid-cols-2 lg:grid-cols-4">
        {STOPPS.map((s, i) => (
          <li key={s.name} className="bg-black p-4">
            <span className="breit text-primary">{i === STOPPS.length - 1 ? "Ziel" : `Stopp ${i + 1}`}</span>
            <b className="mt-1 block">{s.name}</b>
            <span className="text-sm text-white/70">{s.info}</span>
          </li>
        ))}
        <li className="bg-black p-4 text-sm text-white/70">
          <b className="block text-white">Vor dem Losgehen</b>
          {INHALT.wanderung.hinweis}
        </li>
      </ol>
    </div>
  );
}
