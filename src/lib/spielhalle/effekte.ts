import { SCHRIFT } from "./typen";

/** Effekte der Automaten: Funken, aufsteigende Zahlen, Wackeln, Blitz. Nur Optik: nutzt Math.random statt des Spiel-Zufalls,
 *  damit die Spiele (und ihre Tests mit festem Zufall) genau gleich ablaufen, ob mit oder ohne Effekte. */
type Teil = { x: number; y: number; vx: number; vy: number; t: number; dauer: number; farbe: string; r: number; schwer: number };
type Schrift = { x: number; y: number; t: number; dauer: number; text: string; farbe: string; groesse: number };

export class Effekte {
  private teile: Teil[] = [];
  private schriften: Schrift[] = [];
  private wackelT = 0; private wackelDauer = 1; private wackelStaerke = 0;
  private blitzT = 0; private blitzDauer = 1; private blitzFarbe = "#ffffff";

  /** Funken an einer Stelle. */
  funken(x: number, y: number, farbe: string | string[], anzahl = 12, tempo = 150, schwer = 260) {
    const farben = Array.isArray(farbe) ? farbe : [farbe];
    for (let i = 0; i < anzahl; i++) {
      const w = Math.random() * Math.PI * 2, v = tempo * (0.35 + Math.random() * 0.75);
      this.teile.push({ x, y, vx: Math.cos(w) * v, vy: Math.sin(w) * v - tempo * 0.25, t: 0, dauer: 0.55 + Math.random() * 0.5, farbe: farben[i % farben.length], r: 2 + Math.random() * 3.5, schwer });
    }
    if (this.teile.length > 600) this.teile.splice(0, this.teile.length - 600);
  }
  /** Größere Explosion mit Ring aus Funken. */
  explosion(x: number, y: number, farben: string[] = ["#ffd23f", "#e30009", "#ffffff"]) {
    this.funken(x, y, farben, 28, 230, 180);
    this.funken(x, y, "#ffffff", 8, 80, 60);
  }
  /** Aufsteigende Schrift, z. B. „+100“. */
  zahl(x: number, y: number, text: string, farbe = "#ffd23f", groesse = 16) {
    this.schriften.push({ x, y, t: 0, dauer: 0.9, text, farbe, groesse });
    if (this.schriften.length > 12) this.schriften.shift();
  }
  wackeln(staerke = 6, dauer = 0.3) { if (staerke >= this.wackelStaerke * (1 - this.wackelT / this.wackelDauer)) { this.wackelStaerke = staerke; this.wackelDauer = dauer; this.wackelT = 0; } }
  blitz(farbe = "#e30009", dauer = 0.35) { this.blitzFarbe = farbe; this.blitzDauer = dauer; this.blitzT = 0.0001; }

  schritt(dt: number) {
    for (const p of this.teile) { p.t += dt; p.vy += p.schwer * dt; p.vx *= 1 - 1.5 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    this.teile = this.teile.filter((p) => p.t < p.dauer);
    for (const s of this.schriften) { s.t += dt; s.y -= 38 * dt; }
    this.schriften = this.schriften.filter((s) => s.t < s.dauer);
    if (this.wackelT < this.wackelDauer) this.wackelT += dt;
    if (this.blitzT > 0) { this.blitzT += dt; if (this.blitzT > this.blitzDauer) this.blitzT = 0; }
  }
  /** Versatz fürs Wackeln, wird vor dem Zeichnen des Spiels angewendet. */
  versatz(): [number, number] {
    if (this.wackelT >= this.wackelDauer || !this.wackelStaerke) return [0, 0];
    const s = this.wackelStaerke * (1 - this.wackelT / this.wackelDauer);
    return [(Math.random() - 0.5) * 2 * s, (Math.random() - 0.5) * 2 * s];
  }
  zeichnen(g: CanvasRenderingContext2D, breite: number, hoehe: number) {
    for (const p of this.teile) {
      g.globalAlpha = Math.max(0, 1 - p.t / p.dauer);
      g.fillStyle = p.farbe; g.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r);
    }
    for (const s of this.schriften) {
      const k = s.t / s.dauer;
      g.globalAlpha = k < 0.7 ? 1 : Math.max(0, 1 - (k - 0.7) / 0.3);
      g.font = `900 ${s.groesse * (k < 0.15 ? 0.7 + k * 2.5 : 1.05)}px ${SCHRIFT}`; g.textAlign = "center"; g.textBaseline = "middle";
      g.lineWidth = 4; g.strokeStyle = "#000"; g.strokeText(s.text, s.x, s.y); g.fillStyle = s.farbe; g.fillText(s.text, s.x, s.y);
    }
    if (this.blitzT > 0) { g.globalAlpha = 0.45 * (1 - this.blitzT / this.blitzDauer); g.fillStyle = this.blitzFarbe; g.fillRect(-20, -20, breite + 40, hoehe + 40); }
    g.globalAlpha = 1;
  }
}
