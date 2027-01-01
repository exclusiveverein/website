/**
 * @-Erwähnungen im Chat. Die Namen (Spitznamen freigeschalteter Konten) kommen aus `chat_laden`,
 * im Text steht nur „@Name“. „@alle“ erwähnt alle.
 */
export const ALLE = "alle";

export type Teil = { text: string; name?: string };

const wortzeichen = (c: string | undefined) => !!c && /[\p{L}\p{N}_]/u.test(c);
const gleich = (a: string, b: string) => a.toLocaleLowerCase("de") === b.toLocaleLowerCase("de");

/** Zerlegt einen Text in normale Teile und Erwähnungen. Längere Namen gewinnen („Marc1“ vor „Marc“). */
export function zerlegen(text: string, namen: string[]): Teil[] {
  if (!text.includes("@")) return [{ text }];
  const sortiert = [...namen, ALLE].sort((a, b) => b.length - a.length);
  const teile: Teil[] = [];
  let rest = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] !== "@" || wortzeichen(text[i - 1])) continue;
    const name = sortiert.find((n) => gleich(text.slice(i + 1, i + 1 + n.length), n) && !wortzeichen(text[i + 1 + n.length]));
    if (!name) continue;
    if (i > rest) teile.push({ text: text.slice(rest, i) });
    teile.push({ text: text.slice(i, i + 1 + name.length), name });
    rest = i + 1 + name.length;
    i = rest - 1;
  }
  if (rest < text.length) teile.push({ text: text.slice(rest) });
  return teile;
}

/** Wird `ich` in dem Text erwähnt (auch über „@alle“)? */
export function erwaehnt(text: string, namen: string[], ich: string): boolean {
  if (!ich) return false;
  return zerlegen(text, namen).some((t) => t.name && (gleich(t.name, ich) || t.name === ALLE));
}

/** Angefangene Erwähnung direkt vor dem Cursor, z. B. „… @Ma|“ → { start: Position des @, suche: "Ma" }. */
export function angefangen(text: string, cursor: number): { start: number; ende: number; suche: string } | null {
  const m = /(?:^|[^\p{L}\p{N}_])@([\p{L}\p{N}_.-]{0,20})$/u.exec(text.slice(0, cursor));
  if (!m) return null;
  return { start: cursor - m[1].length - 1, ende: cursor, suche: m[1] };
}

/** Passende Namen: erst die mit dem Anfang, dann die, die es enthalten. Sich selbst schlägt man nicht vor. */
export function vorschlaege(namen: string[], suche: string, ich: string, max = 6): string[] {
  const s = suche.toLocaleLowerCase("de");
  const alle = [...namen.filter((n) => !gleich(n, ich)), ALLE];
  const klein = (n: string) => n.toLocaleLowerCase("de");
  return [...alle.filter((n) => klein(n).startsWith(s)), ...alle.filter((n) => !klein(n).startsWith(s) && klein(n).includes(s))].slice(0, max);
}
