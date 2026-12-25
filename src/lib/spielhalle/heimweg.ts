import { Effekte } from "./effekte";
import { FARBE, jeStufe, kante, text, type Automat, type Eingabe, type Stufe, type Zufall } from "./typen";

/**
 * Heimweg: nach dem Fest über die Landstraße und den Bach zurück zu den Zelten.
 * 13 × 13 Felder. Oben fünf Zelte, darunter der Bach mit treibenden Fässern und Flößen, die Wiese, die Straße, unten der Start.
 */
const S = 13, Z = 32;
type Ding = { x: number; laenge: number };
type Spur = { zeile: number; art: "bach" | "strasse"; tempo: number; dinge: Ding[]; farbe: string };

export class Heimweg implements Automat {
  readonly breite = S * Z;
  readonly hoehe = S * Z + 28;
  punkte = 0; vorbei = false; effekte = new Effekte();
  leben = 3; stufe = 1;
  x = 6; y = 12; px = 6 * Z; // px = genaue Lage auf dem Bach
  zelte = [false, false, false, false, false];
  spuren: Spur[] = [];
  zeit = 40; private besteZeile = 12; private tot = 0;
  private zeitMax: number;
  constructor(private z: Zufall = Math.random, readonly stufeWahl: Stufe = "mittel") {
    this.zeitMax = jeStufe(stufeWahl, 55, 40, 30); this.zeit = this.zeitMax;
    if (stufeWahl === "leicht") this.leben = 5;
    this.aufbauen();
  }

  private aufbauen() {
    const f = jeStufe(this.stufeWahl, 0.72, 1, 1.3) * (1 + (this.stufe - 1) * 0.18);
    const spur = (zeile: number, art: Spur["art"], tempo: number, laenge: number, anzahl: number, farbe: string): Spur => {
      const abstand = S / anzahl;
      return { zeile, art, tempo: tempo * f, farbe, dinge: Array.from({ length: anzahl }, (_, i) => ({ x: i * abstand + this.z() * (abstand - laenge) * 0.5, laenge })) };
    };
    this.spuren = [
      spur(1, "bach", 1.6, 3, 3, FARBE.bier), spur(2, "bach", -1.2, 4, 2, "#8a5a2b"), spur(3, "bach", 2.0, 2, 3, FARBE.bier),
      spur(4, "bach", -1.5, 3, 3, "#8a5a2b"), spur(5, "bach", 1.1, 5, 2, FARBE.bier),
      spur(7, "strasse", -2.6, 1, 3, FARBE.rot), spur(8, "strasse", 1.8, 2, 2, FARBE.weiss), spur(9, "strasse", -1.4, 1, 4, FARBE.bier),
      spur(10, "strasse", 2.4, 1, 3, "#4da3ff"), spur(11, "strasse", -1.9, 3, 2, FARBE.rot),
    ];
  }
  private neuStart() { this.x = 6; this.y = 12; this.px = 6 * Z; this.zeit = this.zeitMax; this.besteZeile = 12; }
  private sterben() {
    this.leben--; this.tot = 0.8; if (this.leben <= 0) this.vorbei = true;
    const bach = this.spuren.some((s) => s.zeile === this.y && s.art === "bach");
    this.effekte.funken(this.px + Z / 2, this.y * Z + Z / 2, bach ? ["#4da3ff", "#ffffff"] : [FARBE.rot, FARBE.bier, FARBE.weiss], 26, 190, bach ? 320 : 160);
    this.effekte.blitz(FARBE.rot, 0.4); this.effekte.wackeln(7, 0.35);
  }
  status() { return `${this.leben} Leben, Level ${this.stufe}`; }

  /** Steht man auf etwas, das auf dem Bach treibt? Gibt die Spur zurück. */
  private getragen(): Spur | null {
    const sp = this.spuren.find((s) => s.zeile === this.y && s.art === "bach");
    if (!sp) return null;
    const mitte = (this.px + Z / 2) / Z;
    return sp.dinge.some((d) => { const a = ((d.x % S) + S) % S; return [a, a - S].some((s) => mitte >= s && mitte <= s + d.laenge); }) ? sp : null;
  }
  private ueberfahren(): boolean {
    const sp = this.spuren.find((s) => s.zeile === this.y && s.art === "strasse");
    if (!sp) return false;
    const l = this.px / Z + 0.15, r = this.px / Z + 0.85;
    return sp.dinge.some((d) => { const a = ((d.x % S) + S) % S; return [a, a - S].some((s) => r > s && l < s + d.laenge); });
  }

  schritt(dt: number, e: Eingabe) {
    if (this.vorbei) return;
    for (const sp of this.spuren) for (const d of sp.dinge) d.x += sp.tempo * dt;
    if (this.tot > 0) { this.tot -= dt; if (this.tot <= 0) this.neuStart(); return; }
    this.zeit -= dt;
    if (this.zeit <= 0) { this.sterben(); return; }
    let dx = 0, dy = 0;
    if (e.neu.hoch) dy = -1; else if (e.neu.runter) dy = 1; else if (e.neu.links) dx = -1; else if (e.neu.rechts) dx = 1;
    if (dx || dy) {
      this.y = Math.max(0, Math.min(S - 1, this.y + dy));
      this.px = Math.max(0, Math.min((S - 1) * Z, Math.round(this.px / Z + dx) * Z));
      this.x = Math.round(this.px / Z);
      if (this.y < this.besteZeile) { this.punkte += 10; this.besteZeile = this.y; }
      this.effekte.funken(this.px + Z / 2, this.y * Z + Z - 4, "rgba(255,255,255,.7)", 3, 40, 0);
    }
    if (this.y === 0) {
      const slot = [1, 3, 6, 9, 11].indexOf(Math.round(this.px / Z));
      if (slot < 0 || this.zelte[slot]) { this.sterben(); return; }
      this.zelte[slot] = true; this.punkte += 200 + Math.floor(this.zeit) * 5;
      this.effekte.funken(this.px + Z / 2, Z / 2, [FARBE.gruen, FARBE.weiss, FARBE.bier], 22, 160);
      this.effekte.zahl(this.px + Z / 2, Z + 10, `+${200 + Math.floor(this.zeit) * 5}`, FARBE.gruen);
      if (this.zelte.every(Boolean)) { this.stufe++; this.punkte += 1000; this.zelte = this.zelte.map(() => false); this.aufbauen(); this.effekte.blitz(FARBE.gruen, 0.6); this.effekte.zahl(this.breite / 2, this.hoehe / 2, `Level ${this.stufe}`, FARBE.weiss, 28); }
      this.neuStart(); return;
    }
    const bach = this.spuren.some((s) => s.zeile === this.y && s.art === "bach");
    if (bach) {
      const t = this.getragen();
      if (!t) { this.sterben(); return; }
      this.px += t.tempo * Z * dt;
      if (this.px < -Z / 2 || this.px > (S - 0.5) * Z) { this.sterben(); return; }
      this.x = Math.round(this.px / Z);
    } else if (this.ueberfahren()) this.sterben();
  }

  zeichnen(g: CanvasRenderingContext2D) {
    g.fillStyle = FARBE.grund; g.fillRect(0, 0, this.breite, this.hoehe);
    // Zeltreihe
    g.fillStyle = "#0b2a14"; g.fillRect(0, 0, S * Z, Z);
    [1, 3, 6, 9, 11].forEach((sx, i) => {
      const x = sx * Z, belegt = this.zelte[i];
      g.fillStyle = belegt ? FARBE.rot : "rgba(255,255,255,.12)";
      g.beginPath(); g.moveTo(x + 3, Z - 3); g.lineTo(x + Z / 2, 4); g.lineTo(x + Z - 3, Z - 3); g.closePath(); g.fill();
      g.strokeStyle = FARBE.weiss; g.lineWidth = 2; g.stroke();
    });
    g.fillStyle = "#06203a"; g.fillRect(0, Z, S * Z, 5 * Z);
    g.fillStyle = "#0b2a14"; g.fillRect(0, 6 * Z, S * Z, Z); g.fillRect(0, 12 * Z, S * Z, Z);
    g.fillStyle = "#151515"; g.fillRect(0, 7 * Z, S * Z, 5 * Z);
    g.strokeStyle = "rgba(255,255,255,.25)"; g.setLineDash([12, 12]); g.lineWidth = 2;
    for (let r = 8; r <= 11; r++) { g.beginPath(); g.moveTo(0, r * Z); g.lineTo(S * Z, r * Z); g.stroke(); }
    g.setLineDash([]);
    for (const sp of this.spuren) for (const d of sp.dinge) {
      const a = ((d.x % S) + S) % S;
      for (const s of [a, a - S]) {
        const x = s * Z, y = sp.zeile * Z;
        g.fillStyle = sp.farbe;
        if (sp.art === "bach") { kante(g, x + 2, y + 6, d.laenge * Z - 4, Z - 12, 6); g.fill(); g.strokeStyle = "rgba(0,0,0,.35)"; g.lineWidth = 2; for (let k = 1; k < d.laenge; k++) { g.beginPath(); g.moveTo(x + k * Z, y + 8); g.lineTo(x + k * Z, y + Z - 8); g.stroke(); } }
        else { kante(g, x + 3, y + 5, d.laenge * Z - 6, Z - 10, 7); g.fill(); g.fillStyle = "rgba(0,0,0,.5)"; g.fillRect(x + (sp.tempo > 0 ? d.laenge * Z - 12 : 6), y + 9, 6, Z - 18); }
      }
    }
    // Heimkehrer mit Bierkasten
    const x = this.px, y = this.y * Z;
    if (this.tot > 0) { text(g, "✕", x + Z / 2, y + Z / 2, 26, FARBE.rot, "center", 900); }
    else {
      g.fillStyle = FARBE.weiss; g.beginPath(); g.arc(x + Z / 2, y + 10, 6, 0, Math.PI * 2); g.fill();
      g.fillStyle = FARBE.rot; kante(g, x + 8, y + 16, Z - 16, 12, 3); g.fill();
    }
    g.fillStyle = "#141414"; g.fillRect(0, S * Z, S * Z, 28);
    g.fillStyle = this.zeit < 10 ? FARBE.rot : FARBE.bier; g.fillRect(0, S * Z, (S * Z * Math.max(0, this.zeit)) / this.zeitMax, 4);
    text(g, `Punkte ${this.punkte}`, 10, S * Z + 16, 13);
    text(g, `${"♥".repeat(Math.max(0, this.leben))}  Level ${this.stufe}`, S * Z - 10, S * Z + 16, 13, FARBE.weiss, "right");
  }
}
