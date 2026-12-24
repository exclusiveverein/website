/**
 * Ruhiges Winterbild für das Silvester-Aussehen auf dem Beamer: Schneeflocken, verschneite Hügel mit Tannen
 * und eine Rakete auf dem Weg nach oben. Ohne Bewegung (Beamer), nur Linien und dunkle Flächen, ein roter Akzent.
 */
const FLOCKEN: [number, number, number, number][] = [
  [90, 120, 18, 0.5], [260, 70, 11, 0.35], [420, 190, 14, 0.4], [610, 95, 22, 0.45], [760, 230, 10, 0.3],
  [930, 60, 16, 0.4], [1080, 170, 12, 0.35], [1460, 260, 15, 0.4], [180, 330, 12, 0.3], [520, 380, 9, 0.25],
  [860, 360, 13, 0.3], [1540, 110, 10, 0.3], [340, 520, 10, 0.22], [1010, 470, 9, 0.22],
];
const PUNKTE = Array.from({ length: 34 }, (_, i) => [(i * 211) % 1600, 30 + ((i * 97) % 520), 1.5 + (i % 3)] as const);
const TANNEN: [number, number, number][] = [[150, 752, 1], [215, 770, 0.75], [1180, 735, 1.1], [1262, 760, 0.8], [1335, 748, 0.65], [640, 800, 0.7]];

function Flocke({ x, y, r, o }: { x: number; y: number; r: number; o: number }) {
  return (
    <g transform={`translate(${x} ${y})`} stroke="#fff" strokeOpacity={o} strokeWidth={r > 14 ? 2.4 : 1.8} strokeLinecap="round">
      {[0, 60, 120].map((w) => (
        <g key={w} transform={`rotate(${w})`}>
          <line x1={-r} y1="0" x2={r} y2="0" />
          <path d={`M${r * 0.55} 0 l${r * 0.25} ${-r * 0.25} M${r * 0.55} 0 l${r * 0.25} ${r * 0.25} M${-r * 0.55} 0 l${-r * 0.25} ${-r * 0.25} M${-r * 0.55} 0 l${-r * 0.25} ${r * 0.25}`} fill="none" />
        </g>
      ))}
    </g>
  );
}

function Tanne({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <path transform={`translate(${x} ${y}) scale(${s})`} d="M0 -96 L-26 -50 L-14 -50 L-36 -14 L-20 -14 L-44 22 L44 22 L20 -14 L36 -14 L14 -50 L26 -50 Z M-6 22 V40 H6 V22"
      fill="#000" fillOpacity=".55" stroke="#fff" strokeOpacity=".55" strokeWidth="3" strokeLinejoin="round" />
  );
}

export function WinterBild({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" className={`pointer-events-none absolute inset-0 h-full w-full ${className ?? ""}`}>
      {PUNKTE.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#fff" fillOpacity={0.25 + (i % 4) * 0.1} />)}
      {FLOCKEN.map(([x, y, r, o], i) => <Flocke key={i} x={x} y={y} r={r} o={o} />)}

      {/* Rakete: gestrichelte Spur von unten links, oben ein stiller Stern */}
      <path d="M1010 720 C1080 600 1180 430 1330 250" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="3" strokeDasharray="2 16" strokeLinecap="round" />
      <g transform="translate(1352 222) rotate(38)">
        <path d="M0 -46 C14 -32 16 -8 12 20 L-12 20 C-16 -8 -14 -32 0 -46 Z" fill="#000" fillOpacity=".5" stroke="#fff" strokeWidth="3.5" strokeLinejoin="round" />
        <path d="M0 -46 C7 -39 10 -31 11 -24 L-11 -24 C-10 -31 -7 -39 0 -46 Z" fill="#e30009" />
        <circle cx="0" cy="-6" r="5.5" fill="none" stroke="#fff" strokeWidth="3" />
        <path d="M-12 8 L-24 26 L-12 22 M12 8 L24 26 L12 22" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinejoin="round" />
        <path d="M-6 24 L0 46 L6 24" fill="none" stroke="#ffd9a0" strokeWidth="3.5" strokeLinejoin="round" />
      </g>
      <g transform="translate(1440 120)" stroke="#fff" strokeOpacity=".75" strokeWidth="3" strokeLinecap="round">
        {Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4; return <line key={i} x1={Math.cos(a) * 14} y1={Math.sin(a) * 14} x2={Math.cos(a) * (i % 2 ? 26 : 36)} y2={Math.sin(a) * (i % 2 ? 26 : 36)} />; })}
      </g>

      {/* Verschneite Hügel */}
      <path d="M0 760 C220 690 420 700 640 755 C860 810 1060 700 1260 690 C1420 682 1520 712 1600 730 V900 H0 Z" fill="#000" fillOpacity=".45" />
      <path d="M0 760 C220 690 420 700 640 755 C860 810 1060 700 1260 690 C1420 682 1520 712 1600 730" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="3" />
      {TANNEN.map(([x, y, s], i) => <Tanne key={i} x={x} y={y} s={s} />)}
      <path d="M0 830 C260 790 520 800 800 835 C1080 870 1340 800 1600 815 V900 H0 Z" fill="#000" fillOpacity=".6" />
      <path d="M0 830 C260 790 520 800 800 835 C1080 870 1340 800 1600 815" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="3.5" />
    </svg>
  );
}
