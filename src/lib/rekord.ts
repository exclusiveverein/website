// Persönliche Rekorde nur im eigenen Browser; ohne Speicher läuft alles trotzdem.
export function lesen(k: string): number | null {
  try { const v = localStorage.getItem(`exclusive-${k}`); return v === null ? null : Number(v); } catch { return null; }
}
export function schreiben(k: string, v: number) {
  try { localStorage.setItem(`exclusive-${k}`, String(v)); } catch { /* egal */ }
}
