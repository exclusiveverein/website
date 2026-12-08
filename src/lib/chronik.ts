import { INHALT } from "./inhalte";

// Die Daten liegen in privat.inhalte und werden nach dem Login geladen (siehe inhalte.ts).
/** Orte der bisherigen und geplanten Treffen, je Jahr in zeitlicher Reihenfolge. */
export const CHRONIK = INHALT.chronik;
/** Ungefähre Lage für die Karte. null = Lage noch unklar, erscheint nur in der Liste. */
export const LAGE = INHALT.lage;
/** Zeitpunkt der Treffen je Jahr, in derselben Reihenfolge wie CHRONIK. Nur wo bekannt. */
export const ZEITEN = INHALT.zeiten;
