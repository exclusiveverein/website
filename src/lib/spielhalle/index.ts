import { Ausbruch } from "./ausbruch";
import { Heimweg } from "./heimweg";
import { Keller } from "./keller";
import { Kisten } from "./kisten";
import { Tennis } from "./tennis";
import type { Automat, Stufe } from "./typen";
import { Wespen } from "./wespen";

export type SpielId = "kisten" | "tennis" | "heimweg" | "ausbruch" | "wespen" | "keller";
export type Taste = "links" | "rechts" | "hoch" | "runter" | "aktion";
export type SpielDef = {
  id: SpielId; name: string; text: string; steuerung: string;
  /** Bekanntes Vorbild, damit man gleich weiß, wie es geht (nur als Vergleich, eigenes Spiel mit eigenem Namen) */
  wie: string;
  neu: (stufe: Stufe) => Automat;
  tasten: Taste[];
  tastenNamen?: Partial<Record<Taste, string>>;
  /** Finger oder Maus steuert direkt (Schläger, Brett, Schießer) */
  zeiger?: boolean;
  /** Antippen der Spielfläche löst die Aktion aus */
  tippen?: boolean;
};

export const SPIELE: SpielDef[] = [
  { id: "kisten", wie: "Tetris", name: "Kistenstapler", text: "Bierkisten fallen von oben. Stapel sie so, dass Reihen voll werden, dann verschwinden sie.",
    steuerung: "Pfeile links und rechts schieben, Pfeil hoch dreht, Pfeil runter beschleunigt, Leertaste lässt fallen.",
    neu: (st) => new Kisten(Math.random, st), tasten: ["links", "hoch", "runter", "rechts", "aktion"], tastenNamen: { hoch: "Drehen", aktion: "Fallen" } },
  { id: "tennis", wie: "Pong", name: "Bierdeckel-Tennis", text: "Du gegen den Wirt. Halte den Bierdeckel im Spiel, wer zuerst 7 Punkte hat, gewinnt.",
    steuerung: "Pfeile hoch und runter oder mit dem Finger auf der Fläche ziehen.", neu: (st) => new Tennis(Math.random, st), tasten: ["hoch", "runter"], zeiger: true },
  { id: "heimweg", wie: "Frogger", name: "Heimweg", text: "Nach dem Fest zurück zu den Zelten: über die Landstraße, dann über den Bach auf Fässern und Flößen.",
    steuerung: "Mit den Pfeilen Feld für Feld laufen. Fünf freie Zelte warten oben.", neu: (st) => new Heimweg(Math.random, st), tasten: ["links", "hoch", "runter", "rechts"] },
  { id: "ausbruch", wie: "Breakout", name: "Kronkorken-Ausbruch", text: "Spiel den Kronkorken mit dem Brett gegen die Kistenwand, bis keine Kiste mehr steht.",
    steuerung: "Pfeile links und rechts oder mit dem Finger ziehen, Leertaste oder Tippen spielt ab.", neu: (st) => new Ausbruch(Math.random, st), tasten: ["links", "aktion", "rechts"], tastenNamen: { aktion: "Abspielen" }, zeiger: true, tippen: true },
  { id: "wespen", wie: "Space Invaders", name: "Wespen-Abwehr", text: "Die Wespen wollen ans Bier. Schieß sie mit Korken ab, bevor sie unten ankommen. Bierdeckel geben Deckung.",
    steuerung: "Pfeile links und rechts, Leertaste schießt. Mit dem Finger: ziehen und halten schießt von selbst.", neu: (st) => new Wespen(Math.random, st), tasten: ["links", "aktion", "rechts"], tastenNamen: { aktion: "Schießen" }, zeiger: true },
  { id: "keller", wie: "NetHack", name: "Kellerlabyrinth", text: "Fünf Kellergeschosse voller Ratten, Spinnen und Geister. Ganz unten steht das goldene Fass. Jeder Keller sieht anders aus.",
    steuerung: "Mit den Pfeilen gehen, in ein Viech hineinlaufen greift an, Leertaste wartet eine Runde. Brezeln heilen, Krüge stärken.",
    neu: (st) => new Keller(Math.random, st), tasten: ["links", "hoch", "runter", "rechts", "aktion"], tastenNamen: { aktion: "Warten" } },
];
export const spielDef = (id: string | null) => SPIELE.find((s) => s.id === id) ?? null;
