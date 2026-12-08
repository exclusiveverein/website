/**
 * Minimalistische Linienbilder für die Startseite: Striche in currentColor (passt in Hell- und Dunkelmodus),
 * je Bild genau ein roter Akzent. Rein dekorativ, daher aria-hidden.
 */
const ROT = "#d40000";

function Linie({ className, children, viewBox = "0 0 64 64" }: { className?: string; children: React.ReactNode; viewBox?: string }) {
  return (
    <svg viewBox={viewBox} aria-hidden focusable="false" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className={className}>
      {children}
    </svg>
  );
}

/** Zelt mit Wimpel (Camping). */
export function Zelt({ className }: { className?: string }) {
  return (
    <Linie className={className}>
      <path d="M6 54 L32 14 L58 54 Z" />
      <path d="M32 14 L24 54 M32 14 L40 54" />
      <path d="M32 14 V6" />
      <path d="M32 6 L42 9 L32 12" stroke={ROT} />
      <path d="M2 54 H62" />
    </Linie>
  );
}

/** Hütte mit rauchendem Schornstein (Herbst-Treffen im Haus). */
export function Huette({ className }: { className?: string }) {
  return (
    <Linie className={className}>
      <path d="M10 30 L32 12 L54 30" />
      <path d="M14 27 V54 H50 V27" />
      <path d="M27 54 V40 H37 V54" />
      <path d="M42 18 V10 H47 V22" />
      <path d="M44 6 C 48 4, 48 1, 52 0" stroke={ROT} />
      <path d="M4 54 H60" />
    </Linie>
  );
}

/** Feuerwerk: eine Rakete mit Spur und ein Stern (Silvester). */
export function Feuerwerk({ className }: { className?: string }) {
  return (
    <Linie className={className}>
      <path d="M14 58 C 18 44, 22 34, 30 26" strokeDasharray="2 5" />
      <circle cx="40" cy="20" r="3" fill={ROT} stroke={ROT} />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((w) => {
        const r = (w * Math.PI) / 180;
        return <path key={w} d={`M${40 + Math.cos(r) * 7} ${20 + Math.sin(r) * 7} L${40 + Math.cos(r) * 15} ${20 + Math.sin(r) * 15}`} />;
      })}
      <path d="M12 14 v6 M9 17 h6" />
    </Linie>
  );
}

/** Pokal (Ewige Sieger). */
export function Pokal({ className }: { className?: string }) {
  return (
    <Linie className={className}>
      <path d="M20 8 H44 V22 C44 32 38 38 32 38 C26 38 20 32 20 22 Z" />
      <path d="M20 13 H12 C12 22 16 26 21 27 M44 13 H52 C52 22 48 26 43 27" />
      <path d="M32 38 V48 M22 56 H42 M25 56 V48 H39 V56" />
      <path d="M29 20 L32 16 V30" stroke={ROT} />
    </Linie>
  );
}

/** Sprechblase (Beste Sprüche). */
export function Sprechblase({ className }: { className?: string }) {
  return (
    <Linie className={className}>
      <path d="M8 12 H56 V42 H28 L16 54 V42 H8 Z" />
      <path d="M18 24 H46 M18 32 H36" />
      <circle cx="44" cy="32" r="1.5" fill={ROT} stroke={ROT} />
    </Linie>
  );
}

/** Kartennadel über einer gefalteten Karte (Wo wir waren). */
export function Kartennadel({ className }: { className?: string }) {
  return (
    <Linie className={className}>
      <path d="M6 22 L22 16 L42 22 L58 16 V50 L42 56 L22 50 L6 56 Z" />
      <path d="M22 16 V50 M42 22 V56" strokeOpacity=".45" />
      <path d="M32 40 C 26 32, 24 28, 24 24 a8 8 0 0 1 16 0 c0 4 -2 8 -8 16 Z" stroke={ROT} fill="var(--background, #fff)" />
      <circle cx="32" cy="24" r="2.5" stroke={ROT} />
    </Linie>
  );
}

/** Kamera (Fotos). */
export function Kamera({ className }: { className?: string }) {
  return (
    <Linie className={className}>
      <path d="M6 20 H18 L23 12 H41 L46 20 H58 V52 H6 Z" />
      <circle cx="32" cy="35" r="10" />
      <circle cx="50" cy="27" r="1.5" fill={ROT} stroke={ROT} />
    </Linie>
  );
}

/** Lagerfeuer mit zwei Holzscheiten (Über uns). */
export function Lagerfeuer({ className }: { className?: string }) {
  return (
    <Linie className={className}>
      <path d="M32 44 C 22 40, 22 30, 30 22 C 30 30, 36 30, 34 18 C 44 26, 44 40, 32 44 Z" stroke={ROT} />
      <path d="M12 56 L52 44 M12 44 L52 56" />
      <path d="M48 12 v4 M46 14 h4 M16 18 v3 M14.5 19.5 h3" strokeOpacity=".6" />
    </Linie>
  );
}

/** Dokument mit Siegel (Vereinsunterlagen). */
export function Dokument({ className }: { className?: string }) {
  return (
    <Linie className={className}>
      <path d="M14 6 H40 L50 16 V58 H14 Z" />
      <path d="M40 6 V16 H50" />
      <path d="M21 26 H43 M21 34 H43 M21 42 H32" />
      <circle cx="41" cy="47" r="5" stroke={ROT} />
    </Linie>
  );
}

/** Briefumschlag (Kontakt). */
export function Brief({ className }: { className?: string }) {
  return (
    <Linie className={className}>
      <path d="M6 16 H58 V50 H6 Z" />
      <path d="M6 16 L32 36 L58 16" />
      <path d="M6 50 L26 32 M58 50 L38 32" strokeOpacity=".45" />
      <circle cx="52" cy="14" r="5" fill={ROT} stroke={ROT} />
    </Linie>
  );
}

/** Zwei Hände-Haken-Liste (Wer ist dabei). */
export function Liste({ className }: { className?: string }) {
  return (
    <Linie className={className}>
      <path d="M12 8 H52 V58 H12 Z" />
      <path d="M20 22 l4 4 l7 -8" stroke={ROT} />
      <path d="M36 22 H44 M20 36 H44 M20 48 H44" />
    </Linie>
  );
}

/** Passendes Bild zu einem Termin (nach Name des Treffens). */
export function TerminBild({ name, className }: { name: string; className?: string }) {
  const n = name.toLowerCase();
  if (n.includes("silvester")) return <Feuerwerk className={className} />;
  if (n.includes("camping") || n.includes("zelt")) return <Zelt className={className} />;
  return <Huette className={className} />;
}
