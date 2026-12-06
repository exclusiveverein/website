/** Erklärgrafiken für Beerpong und Flunkyball. Linien in currentColor, damit Hell- und Dunkelmodus passen. */
const ROT = "#d40000";
const WASSER = "#4aa3df";

function Pyramide({ x, y, r, spitze, getroffen = [] as number[], bombe = [] as number[] }: { x: number; y: number; r: number; spitze: "rechts" | "links"; getroffen?: number[]; bombe?: number[] }) {
  const becher: { cx: number; cy: number }[] = [];
  for (let reihe = 0; reihe < 4; reihe++) for (let i = 0; i <= 3 - reihe; i++) {
    const dx = reihe * r * 1.75 * (spitze === "rechts" ? 1 : -1);
    becher.push({ cx: x + dx, cy: y + (i - (3 - reihe) / 2) * r * 2.05 });
  }
  return (
    <g>
      {becher.map((b, i) => (
        <g key={i} opacity={getroffen.includes(i) ? 0.25 : 1}>
          <circle cx={b.cx} cy={b.cy} r={r} fill={bombe.includes(i) ? ROT : "#fff"} stroke={ROT} strokeWidth={r * 0.28} />
          <circle cx={b.cx} cy={b.cy} r={r * 0.55} fill={bombe.includes(i) ? "#fff" : WASSER} opacity={bombe.includes(i) ? 0.5 : 0.85} />
        </g>
      ))}
    </g>
  );
}

function Bild({ titel, children, viewBox, unterschrift }: { titel: string; children: React.ReactNode; viewBox: string; unterschrift?: string }) {
  return (
    <figure className="kante bg-foreground/[.04] p-3 sm:p-4">
      <svg viewBox={viewBox} role="img" aria-label={titel} className="h-auto w-full text-foreground" fontFamily="inherit">{children}</svg>
      {unterschrift && <figcaption className="mt-2 text-sm text-muted">{unterschrift}</figcaption>}
    </figure>
  );
}

/** Tisch von oben: zwei Dreiecke aus Wasserbechern, eigene Getränke am Rand. */
export function BeerpongTisch() {
  return (
    <Bild titel="Beerpong-Tisch von oben" viewBox="0 0 480 200" unterschrift="Je 10 Wasserbecher als Dreieck, Spitze zur Mitte. Getrunken wird aus dem eigenen Getränk neben dem Tisch.">
      <rect x="40" y="30" width="400" height="140" fill="currentColor" opacity=".07" stroke="currentColor" strokeOpacity=".35" strokeWidth="2" />
      <line x1="240" y1="30" x2="240" y2="170" stroke="currentColor" strokeOpacity=".25" strokeDasharray="5 6" />
      <Pyramide x={62} y={100} r={11} spitze="rechts" />
      <Pyramide x={418} y={100} r={11} spitze="links" />
      {/* Ballflug */}
      <path d="M 300 150 Q 200 40 125 98" fill="none" stroke={ROT} strokeWidth="2" strokeDasharray="4 5" />
      <circle cx="300" cy="150" r="6" fill="#fff" stroke="currentColor" strokeOpacity=".5" />
      {/* eigene Getränke */}
      {[[18, 62], [18, 138], [462, 62], [462, 138]].map(([x, y]) => (
        <g key={`${x}-${y}`}><rect x={x - 7} y={y - 11} width="14" height="22" rx="3" fill="#e9b23a" stroke="currentColor" strokeOpacity=".5" /><rect x={x - 7} y={y - 11} width="14" height="5" rx="2" fill="#fff" /></g>
      ))}
      <text x="40" y="20" fontSize="13" fontWeight="700" fill="currentColor">Team A</text>
      <text x="440" y="20" fontSize="13" fontWeight="700" fill="currentColor" textAnchor="end">Team B</text>
      <text x="240" y="192" fontSize="11" fill="currentColor" opacity=".6" textAnchor="middle">Ellbogen bleibt hinter der Tischkante</text>
    </Bild>
  );
}

/** Bombe: beide treffen denselben Becher, die direkten Nachbarn fliegen mit. */
export function BeerpongBombe() {
  return (
    <Bild titel="Bombe: getroffener Becher und alle direkten Nachbarn kommen vom Tisch" viewBox="0 0 260 150" unterschrift="Bombe: Becher plus alle direkt berührenden Becher sind weg.">
      <Pyramide x={60} y={75} r={15} spitze="rechts" bombe={[1, 2, 4, 5, 6, 7, 8]} />
      <circle cx={86} cy={75} r="44" fill="none" stroke={ROT} strokeWidth="2" strokeDasharray="3 4" />
      <text x={86} y={76} fontSize="30" textAnchor="middle" dominantBaseline="central">💥</text>
      <text x="218" y="70" fontSize="12" fontWeight="700" fill="currentColor" textAnchor="middle">2 Bälle,</text>
      <text x="218" y="86" fontSize="12" fontWeight="700" fill="currentColor" textAnchor="middle">1 Becher</text>
    </Bild>
  );
}

/** Bounce von der Seite: Ball setzt auf und zählt doppelt. */
export function BeerpongBounce() {
  return (
    <Bild titel="Bounce: aufgesetzter Ball zählt zwei Becher" viewBox="0 0 220 150" unterschrift="Bounce: zählt zwei Becher, darf aber abgewehrt werden.">
      <line x1="10" y1="120" x2="210" y2="120" stroke="currentColor" strokeOpacity=".5" strokeWidth="3" />
      <path d="M 20 40 Q 70 40 100 118 Q 130 60 168 92" fill="none" stroke={ROT} strokeWidth="2" strokeDasharray="4 5" />
      <circle cx="100" cy="114" r="5" fill="#fff" stroke="currentColor" strokeOpacity=".6" />
      <path d="M 158 120 L 154 88 L 194 88 L 190 120 Z" fill={ROT} />
      <rect x="153" y="86" width="42" height="5" fill="#fff" opacity=".6" />
      <text x="110" y="142" fontSize="12" fontWeight="700" fill="currentColor" textAnchor="middle">×2</text>
    </Bild>
  );
}

/** Flunkyball-Feld von oben: zwei Linien, Zielflasche in der Mitte, Läufer nach einem Treffer. */
export function FlunkyFeld() {
  const spieler = [50, 90, 130, 170];
  return (
    <Bild titel="Flunkyball-Feld von oben" viewBox="0 0 480 230" unterschrift="Trifft Team A die Flasche, trinkt Team A. Team B holt den Ball, stellt die Flasche auf, läuft zurück und ruft „Stopp“.">
      <line x1="80" y1="20" x2="80" y2="200" stroke="currentColor" strokeOpacity=".5" strokeWidth="2" strokeDasharray="6 5" />
      <line x1="400" y1="20" x2="400" y2="200" stroke="currentColor" strokeOpacity=".5" strokeWidth="2" strokeDasharray="6 5" />
      <text x="240" y="222" fontSize="11" fill="currentColor" opacity=".6" textAnchor="middle">etwa 10 Meter („7 Philipp-Schritte“)</text>
      <line x1="90" y1="210" x2="390" y2="210" stroke="currentColor" strokeOpacity=".3" />
      {spieler.map((y) => (
        <g key={`a${y}`}>
          <circle cx="50" cy={y} r="11" fill={ROT} />
          <rect x="66" y={y - 7} width="8" height="14" rx="2" fill="#e9b23a" stroke="currentColor" strokeOpacity=".4" />
        </g>
      ))}
      {spieler.map((y) => (
        <g key={`b${y}`}>
          <circle cx="430" cy={y} r="11" fill="currentColor" opacity=".75" />
          <rect x="406" y={y - 7} width="8" height="14" rx="2" fill="#e9b23a" stroke="currentColor" strokeOpacity=".4" />
        </g>
      ))}
      {/* Zielflasche, umgefallen */}
      <g transform="rotate(70 240 110)">
        <rect x="233" y="92" width="14" height="34" rx="4" fill={WASSER} opacity=".8" stroke="currentColor" strokeOpacity=".5" />
        <rect x="237" y="84" width="6" height="9" fill="currentColor" opacity=".5" />
      </g>
      <text x="240" y="80" fontSize="11" fontWeight="700" fill="currentColor" textAnchor="middle">Zielflasche</text>
      {/* Wurf */}
      <path d="M 62 50 Q 150 0 232 104" fill="none" stroke={ROT} strokeWidth="2" strokeDasharray="4 5" />
      {/* Ball rollt weg, Läufer */}
      <circle cx="300" cy="165" r="6" fill="#fff" stroke="currentColor" strokeOpacity=".6" />
      <path d="M 425 125 Q 360 175 310 167" fill="none" stroke="currentColor" strokeOpacity=".7" strokeWidth="2" markerEnd="url(#pfeil)" />
      <defs>
        <marker id="pfeil" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="currentColor" /></marker>
      </defs>
      <text x="50" y="18" fontSize="13" fontWeight="700" fill="currentColor" textAnchor="middle">Team A</text>
      <text x="430" y="18" fontSize="13" fontWeight="700" fill="currentColor" textAnchor="middle">Team B</text>
      <text x="120" y="120" fontSize="11" fontWeight="700" fill={ROT}>trinkt</text>
      <text x="250" y="190" fontSize="11" fontWeight="700" fill="currentColor">läuft, ruft „Stopp“</text>
    </Bild>
  );
}
