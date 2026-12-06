import { Card } from "@/components/ui/card";

const ROT = "#d40000";
const WASSER = "#e9b23a";

/** Tisch von oben: großer Becher in der Mitte, Ring aus Bechern, zwei Startbecher. */
function RageCageTisch() {
  const ring = Array.from({ length: 18 }, (_, i) => {
    const w = (i / 18) * Math.PI * 2;
    return { x: 240 + Math.cos(w) * 52, y: 110 + Math.sin(w) * 52 };
  });
  return (
    <figure className="kante bg-foreground/[.04] p-3 sm:p-4">
      <svg viewBox="0 0 480 230" role="img" aria-label="Rage-Cage-Tisch von oben" className="h-auto w-full text-foreground">
        <rect x="40" y="20" width="400" height="180" rx="8" fill="currentColor" opacity=".07" stroke="currentColor" strokeOpacity=".35" strokeWidth="2" />
        {ring.map((b, i) => (
          <g key={i}><circle cx={b.x} cy={b.y} r="11" fill="#fff" stroke={ROT} strokeWidth="3" /><circle cx={b.x} cy={b.y} r="6" fill={WASSER} /></g>
        ))}
        <circle cx="240" cy="110" r="24" fill="#fff" stroke={ROT} strokeWidth="4" />
        <circle cx="240" cy="110" r="16" fill={WASSER} />
        <text x="240" y="114" fontSize="10" fontWeight="700" textAnchor="middle" fill="#000">Cage</text>
        {/* zwei Startbecher, leer */}
        {[[90, 110], [390, 110]].map(([x, y]) => (
          <g key={x}><circle cx={x} cy={y} r="12" fill="#fff" stroke={ROT} strokeWidth="3" /><circle cx={x} cy={y} r="7" fill="currentColor" opacity=".08" /></g>
        ))}
        <path d="M 78 150 Q 70 128 86 116" fill="none" stroke={ROT} strokeWidth="2" strokeDasharray="4 5" />
        <circle cx="76" cy="156" r="5" fill="#fff" stroke="currentColor" strokeOpacity=".5" />
        <path d="M 402 150 Q 410 128 394 116" fill="none" stroke={ROT} strokeWidth="2" strokeDasharray="4 5" />
        <circle cx="404" cy="156" r="5" fill="#fff" stroke="currentColor" strokeOpacity=".5" />
        <text x="90" y="84" fontSize="12" fontWeight="700" fill="currentColor" textAnchor="middle">Start 1</text>
        <text x="390" y="84" fontSize="12" fontWeight="700" fill="currentColor" textAnchor="middle">Start 2</text>
        <path d="M 120 190 Q 240 222 360 190" fill="none" stroke="currentColor" strokeOpacity=".5" strokeWidth="2" markerEnd="url(#rc-pfeil)" />
        <defs><marker id="rc-pfeil" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="currentColor" /></marker></defs>
        <text x="240" y="226" fontSize="11" fill="currentColor" opacity=".6" textAnchor="middle">Becher wandern im Uhrzeigersinn weiter</text>
      </svg>
      <figcaption className="mt-2 text-sm text-muted">Ein großer Becher in der Mitte, rundherum etwa 18 Becher. Zwei leere Becher starten gegenüber.</figcaption>
    </figure>
  );
}

const ABLAUF: [string, string][] = [
  ["Aufbau", "In die Mitte kommt ein großer Becher, der Cage. Rundherum stehen etwa 18 Becher mit je einem Schluck. Alle stehen um den Tisch."],
  ["Start", "Zwei Spieler, die sich gegenüberstehen, nehmen je einen Becher aus dem Ring, trinken ihn leer und beginnen."],
  ["Werfen", "Der Ball muss einmal auf dem Tisch aufkommen und dann im eigenen leeren Becher landen."],
  ["Weitergeben", "Klappt es beim ersten Versuch, darf der Becher an jeden am Tisch gehen. Sonst geht er an den linken Nachbarn."],
  ["Stapeln", "Trifft jemand, bevor sein rechter Nachbar fertig ist, stellt er seinen Becher in dessen Becher. Der Gestapelte trinkt einen neuen Becher aus dem Ring und wirft dann mit dem Stapel weiter."],
  ["Ende", "Sind alle Ringbecher weg, muss der nächste Gestapelte den Cage austrinken. Damit ist die Runde vorbei."],
];
const REGELN: [string, string][] = [
  ["Musik", "Bei Rage Cage läuft immer „Gas Gas Gas“."],
  ["Getränk", "Jeder trinkt sein eigenes Getränk. In den Ringbechern ist ein Schluck davon, nicht mehr."],
  ["Ohne Alkohol", "Wer nichts Alkoholisches trinkt, füllt die Becher mit Wasser oder Limo und spielt ganz normal mit."],
  ["Ball weg", "Fällt der Ball vom Tisch, holt ihn der Werfer selbst. Weitergespielt wird ohne Pause."],
  ["Streitfall", "Die Runde entscheidet per Zuruf, sonst der Vorstand."],
];

export function RageCage() {
  return (
    <div className="grid gap-x-4 lg:grid-cols-2">
      <Card title="So läuft eine Runde">
        <div className="mb-4"><RageCageTisch /></div>
        <ol className="grid gap-3">
          {ABLAUF.map(([t, b], i) => (
            <li key={t} className="grid grid-cols-[2rem_1fr] gap-2">
              <span className="breit text-xl text-primary">{i + 1}</span>
              <span><b>{t}.</b> {b}</span>
            </li>
          ))}
        </ol>
      </Card>
      <Card title="Hausregeln">
        <dl className="grid gap-3">
          {REGELN.map(([t, b]) => (
            <div key={t} className="border-l-4 border-primary pl-3">
              <dt className="font-semibold">{t}</dt>
              <dd className="text-muted">{b}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  );
}
