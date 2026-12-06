import { Card } from "@/components/ui/card";

const ROT = "#d40000";

/** Drei Schläuche an einem Trichter. */
function DreierTrichter() {
  return (
    <figure className="kante bg-foreground/[.04] p-3 sm:p-4">
      <svg viewBox="0 0 320 220" role="img" aria-label="Dreier-Trichter: ein Trichter, drei Schläuche" className="mx-auto h-auto w-full max-w-sm text-foreground">
        <path d="M110 18 L210 18 L172 78 L148 78 Z" fill="#e9b23a" stroke="currentColor" strokeOpacity=".6" strokeWidth="2" />
        <rect x="104" y="12" width="112" height="9" rx="3" fill={ROT} />
        <rect x="148" y="78" width="24" height="14" fill={ROT} />
        {[[-70, 0], [0, 1], [70, 2]].map(([dx, i]) => (
          <g key={i}>
            <path d={`M160 92 C160 130 ${160 + dx} 130 ${160 + dx} 190`} fill="none" stroke="#e9b23a" strokeWidth="9" strokeLinecap="round" opacity=".9" />
            <path d={`M160 92 C160 130 ${160 + dx} 130 ${160 + dx} 190`} fill="none" stroke="currentColor" strokeOpacity=".35" strokeWidth="11" strokeLinecap="round" />
            <circle cx={160 + dx} cy={200} r="12" fill={ROT} />
          </g>
        ))}
      </svg>
      <figcaption className="mt-2 text-sm text-muted">Ein Trichter, drei Schläuche, drei auf einmal.</figcaption>
    </figure>
  );
}

function Liste({ punkte }: { punkte: [string, string][] }) {
  return (
    <dl className="grid gap-3">
      {punkte.map(([t, b]) => (
        <div key={t} className="border-l-4 border-primary pl-3">
          <dt className="font-semibold">{t}</dt>
          <dd className="text-muted">{b}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Trichtern() {
  return (
    <div className="grid gap-x-4 lg:grid-cols-2">
      <Card title="Der Dreier-Trichter"><DreierTrichter /></Card>
      <Card title="So läuft’s">
        <Liste punkte={[
          ["Zu dritt", "Drei stellen sich an die Schläuche, der Trichter wird gefüllt, alle trinken gleichzeitig."],
          ["Musik", "Dazu läuft immer „Bier aus dem Schlauch trinken“. Ohne das Lied wird nicht getrichtert."],
          ["Halter", "Einer hält den Trichter hoch und füllt nach. Der Rest feuert an."],
        ]} />
      </Card>
    </div>
  );
}

export function MortalKombat() {
  return (
    <div className="grid gap-x-4 lg:grid-cols-2">
      <Card title="Die Frage">
        <p className="breit text-2xl leading-tight">„Kennst du eigentlich Mortal Kombat?“</p>
        <p className="mt-3 text-muted">Egal, was du antwortest: Ja, nein, vielleicht. Du musst exen.</p>
      </Card>
      <Card title="Der Bluff">
        <Liste punkte={[
          ["„Kennst du eigentlich Mo… dern Family?“", "Muss niemand trinken. Aber der Schreck war da."],
          ["„Kennst du eigentlich Mortadella?“", "Auch kein Exen. Nur ein kurzer Moment der Angst."],
        ]} />
      </Card>
    </div>
  );
}
