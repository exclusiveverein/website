/** Gemeinsame Teile der Spielhalle. Die Spiele rechnen ohne DOM, nur zeichnen() bekommt eine Leinwand. */
export type Eingabe = {
  /** gehaltene Richtungen */
  links: boolean; rechts: boolean; hoch: boolean; runter: boolean; aktion: boolean;
  /** einmal gedrückt seit dem letzten Schritt */
  neu: { links?: boolean; rechts?: boolean; hoch?: boolean; runter?: boolean; aktion?: boolean };
  /** Zeiger (Finger oder Maus) in Spielkoordinaten, falls gerade gedrückt */
  zeiger: { x: number; y: number } | null;
};
export const ruhe = (): Eingabe => ({ links: false, rechts: false, hoch: false, runter: false, aktion: false, neu: {}, zeiger: null });

export interface Automat {
  readonly breite: number;
  readonly hoehe: number;
  punkte: number;
  vorbei: boolean;
  /** Text für die Statuszeile, z. B. Leben und Stufe */
  status(): string;
  schritt(dt: number, e: Eingabe): void;
  zeichnen(g: CanvasRenderingContext2D): void;
  /** Optik obendrauf (Funken, Wackeln), zeichnet die Spielhalle nach dem Spiel. */
  effekte?: import("./effekte").Effekte;
}

export const FARBE = { grund: "#000000", weiss: "#ffffff", rot: "#e30009", dunkelrot: "#7a0006", bier: "#ffb000", grau: "#3a3a3a", hellgrau: "#9a9a9a", gruen: "#3ddc84" } as const;
export const SCHRIFT = '"Archivo Variable", Archivo, system-ui, sans-serif';
export type Zufall = () => number;
export type Stufe = "leicht" | "mittel" | "schwer";
export const STUFEN: Stufe[] = ["leicht", "mittel", "schwer"];
/** Wert je nach Stufe wählen. */
export const jeStufe = <T,>(s: Stufe, leicht: T, mittel: T, schwer: T) => (s === "leicht" ? leicht : s === "schwer" ? schwer : mittel);
export const zwischen = (z: Zufall, a: number, b: number) => a + Math.floor(z() * (b - a + 1));
export const klemm = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/** Abgeschrägtes Rechteck wie die Kanten im Logo. */
export function kante(g: CanvasRenderingContext2D, x: number, y: number, b: number, h: number, s = Math.min(b, h) * 0.22) {
  g.beginPath();
  g.moveTo(x + s, y); g.lineTo(x + b, y); g.lineTo(x + b, y + h - s); g.lineTo(x + b - s, y + h); g.lineTo(x, y + h); g.lineTo(x, y + s); g.closePath();
}
export function text(g: CanvasRenderingContext2D, t: string, x: number, y: number, groesse: number, farbe: string = FARBE.weiss, ausrichtung: CanvasTextAlign = "left", gewicht = 700) {
  g.fillStyle = farbe; g.font = `${gewicht} ${groesse}px ${SCHRIFT}`; g.textAlign = ausrichtung; g.textBaseline = "middle"; g.fillText(t, x, y);
}
