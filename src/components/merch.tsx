"use client";
import Image from "next/image";
import { useState } from "react";
import { ZoomBild } from "@/components/ui/zoom-bild";
import logo from "@/lib/logo.png";

type Teil = { name: string; text: string; details: string[]; form: React.ReactNode; logo: { x: number; y: number; b: number }; unter?: string; status?: "nach" | "nicht"; ruecken?: boolean; bild?: { datei: string; alt: string; rand?: boolean } };

const STOFF = "#141414";
const NAHT = "#3a3a3a";

const TEILE: Teil[] = [
  {
    name: "T-Shirt",
    text: "Das exklusive Shirt zum Vereinsstart. Vorne das Logo, hinten Trichter, Bierflasche und alle Orte bis 2023.",
    details: ["Schwarz, Damen- und Herrenschnitt", "Brust: Logo, Exclusive, est. 2014", "Rücken mit Chronik"],
    status: "nicht", ruecken: true,
    form: <path d="M60 30 L85 20 Q100 34 115 20 L140 30 L176 60 L156 84 L142 74 L142 182 L58 182 L58 74 L44 84 L24 60 Z" fill={STOFF} stroke={NAHT} strokeWidth="2" strokeLinejoin="round" />,
    logo: { x: 63, y: 36, b: 17 }, bild: { datei: "shirt-vorne.webp", alt: "Vorderseite: Logo mit Schriftzug Exclusive und est. 2014 auf der Brust" },
  },
  {
    name: "Pullover",
    text: "Für Herbst-GT und Silvesternächte am Feuer.",
    details: ["Schwarz", "Logo auf der Brust"],
    status: "nach",
    form: (
      <g stroke={NAHT} strokeWidth="2" strokeLinejoin="round">
        <path d="M62 38 L84 28 Q100 40 116 28 L138 38 Q160 48 168 80 L182 160 L164 166 L148 98 L144 180 L56 180 L52 98 L36 166 L18 160 L32 80 Q40 48 62 38 Z" fill={STOFF} />
        <path d="M82 30 Q100 2 118 30 Q100 46 82 30 Z" fill="#1f1f1f" />
        <path d="M56 170 L144 170 M164 156 L180 151 M36 156 L20 151" fill="none" />
      </g>
    ),
    logo: { x: 50, y: 48, b: 24 },
  },
  {
    name: "Beanie",
    text: "Geschenk an alle Mitglieder zu 10 Jahren Exclusive.",
    details: ["Schwarz", "Logo mit Weihnachtsmütze am Umschlag"],
    status: "nach",
    form: (
      <g stroke={NAHT} strokeWidth="2">
        <circle cx="100" cy="42" r="14" fill="#1f1f1f" />
        <path d="M46 132 Q44 56 100 52 Q156 56 154 132 Z" fill={STOFF} />
        <rect x="40" y="122" width="120" height="40" rx="5" fill="#1b1b1b" />
        {[56, 72, 88, 112, 128, 144].map((x) => <line key={x} x1={x} y1="126" x2={x} y2="158" strokeOpacity=".6" />)}
      </g>
    ),
    logo: { x: 50, y: 66, b: 30 }, bild: { datei: "beanie-logo.webp", alt: "Logo mit Weihnachtsmütze", rand: true },
  },
  {
    name: "Socken",
    text: "Ebenfalls ein Geschenk an die Mitglieder.",
    details: ["Mit Logo"],
    status: "nach",
    form: (
      <g stroke={NAHT} strokeWidth="2" strokeLinejoin="round">
        {[[44, "#1b1b1b"], [86, STOFF]].map(([x, f]) => (
          <g key={x as number} transform={`translate(${x} 0)`}>
            <path d="M8 24 L52 24 L52 120 Q52 140 66 150 L86 162 Q100 172 92 184 Q84 194 66 186 L22 162 Q8 154 8 132 Z" fill={f as string} />
            <path d="M8 24 L52 24 L52 40 L8 40 Z" fill="#d40000" stroke="none" />
            <path d="M8 34 L52 34" stroke="#fff" strokeOpacity=".5" />
          </g>
        ))}
      </g>
    ),
    logo: { x: 56, y: 40, b: 16 },
  },
  {
    name: "Bierkrug",
    text: "Der Vereinskrug für das Fass am Abend, auf Wunsch mit eigenem Namen.",
    details: ["0,5 l, Porzellan in Feingrau", "Logo aufgedruckt", "Mit Namen möglich"],
    status: "nach",
    form: (
      <g>
        <path d="M134 72 Q176 70 176 106 Q176 142 134 140" fill="none" stroke="#b9b9b4" strokeWidth="16" strokeLinecap="round" />
        <rect x="52" y="38" width="86" height="140" rx="10" fill="#d6d6d1" stroke="#a9a9a4" strokeWidth="2" />
        <ellipse cx="95" cy="40" rx="43" ry="7" fill="#f1f1ee" stroke="#a9a9a4" strokeWidth="2" />
      </g>
    ),
    logo: { x: 47.5, y: 55, b: 28 },
  },
];

const STATUS = { nach: "Nachbestellbar", nicht: "Nicht nachbestellbar" } as const;

function Karte({ t }: { t: Teil }) {
  const [hinten, setHinten] = useState(false);
  const [gross, setGross] = useState(false);
  const ruecken = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/shirt-ruecken.webp`;
  return (
    <li className="kante flex flex-col bg-background">
      <div className="relative aspect-square bg-foreground/[.05]">
        <svg viewBox="0 0 200 200" aria-hidden className="absolute inset-0 h-full w-full p-4">{t.form}</svg>
        {hinten ? (
          <button type="button" onClick={() => setGross(true)} aria-label="Rückseite groß ansehen" className="absolute left-1/2 top-[54%] w-[34%] -translate-x-1/2 -translate-y-1/2 cursor-zoom-in">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={ruecken} alt="Rückseite: Trichter mit Schlauch um eine Bierflasche, darunter alle Orte von 2015 bis 2023" className="w-full" />
          </button>
        ) : (
          <div className="absolute grid -translate-x-1/2 -translate-y-1/2 justify-items-center" style={{ left: `${t.logo.x}%`, top: `${t.logo.y}%`, width: `${t.logo.b}%` }}>
            {t.bild
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/${t.bild.datei}`} alt={t.bild.alt} className={`h-auto w-full ${t.bild.rand ? "[filter:drop-shadow(0_0_1px_#fff)_drop-shadow(0_0_1px_#fff)]" : ""}`} />
              : <Image src={logo} alt="" className="h-auto w-full [filter:drop-shadow(0_0_1px_#fff)_drop-shadow(0_0_1px_#fff)]" />}
            {t.unter && <span className="mt-0.5 whitespace-nowrap text-[clamp(8px,1.6vw,12px)] font-semibold tracking-wide text-white/85">{t.unter}</span>}
          </div>
        )}
        {t.status && (
          <span className={`absolute left-3 top-3 px-2 py-1 text-xs font-semibold ${t.status === "nach" ? "brand text-white" : "bg-foreground text-background"}`}>{STATUS[t.status]}</span>
        )}
        {t.ruecken && (
          <div className="absolute bottom-3 right-3 flex text-xs font-semibold" role="group" aria-label="Seite">
            {(["Vorne", "Hinten"] as const).map((s, i) => (
              <button key={s} type="button" aria-pressed={hinten === (i === 1)} onClick={() => setHinten(i === 1)}
                className={`px-2.5 py-1.5 ${hinten === (i === 1) ? "brand text-white" : "bg-foreground/10 hover:bg-foreground/20"}`}>{s}</button>
            ))}
          </div>
        )}
      </div>
      {gross && <ZoomBild url={ruecken} titel="T-Shirt Rückseite" schliessen={() => setGross(false)} />}
      <div className="flex flex-1 flex-col p-5">
        <h3 className="breit text-xl">{t.name}</h3>
        <p className="mt-2 text-muted">{t.text}</p>
        <ul className="mt-3 grid gap-1 text-sm">
          {t.details.map((d) => <li key={d} className="flex gap-2"><span aria-hidden className="mt-2 size-1.5 shrink-0 bg-primary" />{d}</li>)}
        </ul>
      </div>
    </li>
  );
}

/** Vereinsmerch als gezeichnete Ansichten mit dem echten Logo, beim Shirt auch die echte Rückseite. */
export function Merch() {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {TEILE.map((t) => <Karte key={t.name} t={t} />)}
    </ul>
  );
}
