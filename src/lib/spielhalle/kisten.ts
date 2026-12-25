import { Effekte } from "./effekte";
import { FARBE, jeStufe, kante, text, type Automat, type Eingabe, type Stufe, type Zufall } from "./typen";

/** Kistenstapler: fallende Bierkisten-Formen so stapeln, dass Reihen voll werden. Feld 9 × 16. */
const B = 9, H = 16, Z = 28, SEITE = 124;
const FORMEN: number[][][] = [
  [[0, 0], [1, 0], [2, 0], [3, 0]],
  [[0, 0], [1, 0], [0, 1], [1, 1]],
  [[0, 0], [1, 0], [2, 0], [1, 1]],
  [[0, 0], [1, 0], [2, 0], [0, 1]],
  [[0, 0], [1, 0], [2, 0], [2, 1]],
  [[1, 0], [2, 0], [0, 1], [1, 1]],
  [[0, 0], [1, 0], [1, 1], [2, 1]],
];
const FARBEN = [FARBE.rot, FARBE.bier, "#d9d9d9", "#b8001f", "#ff7a00", FARBE.dunkelrot, "#c79a3a"];
const PUNKTE = [0, 100, 300, 500, 800];

type Teil = { form: number; zellen: number[][]; x: number; y: number };

export class Kisten implements Automat {
  readonly breite = B * Z + SEITE;
  readonly hoehe = H * Z;
  punkte = 0; vorbei = false; effekte = new Effekte();
  feld: (number | null)[][] = Array.from({ length: H }, () => Array(B).fill(null));
  teil!: Teil; naechste: number; reihen = 0; stufe = 1;
  private fall = 0; private wiederholen = 0; private beutel: number[] = [];
  constructor(private z: Zufall = Math.random, readonly stufeWahl: Stufe = "mittel") { this.naechste = this.ziehen(); this.neuesTeil(); }

  private ziehen() {
    if (!this.beutel.length) { this.beutel = [0, 1, 2, 3, 4, 5, 6]; for (let i = 6; i > 0; i--) { const j = Math.floor(this.z() * (i + 1)); [this.beutel[i], this.beutel[j]] = [this.beutel[j], this.beutel[i]]; } }
    return this.beutel.pop()!;
  }
  private neuesTeil() {
    const form = this.naechste;
    this.naechste = this.ziehen();
    this.teil = { form, zellen: FORMEN[form].map((c) => [...c]), x: 3, y: 0 };
    if (!this.passt(this.teil.zellen, this.teil.x, this.teil.y)) this.vorbei = true;
  }
  passt(zellen: number[][], x: number, y: number) {
    return zellen.every(([cx, cy]) => { const fx = x + cx, fy = y + cy; return fx >= 0 && fx < B && fy < H && (fy < 0 || this.feld[fy][fx] === null); });
  }
  bewegen(dx: number) { if (this.passt(this.teil.zellen, this.teil.x + dx, this.teil.y)) { this.teil.x += dx; return true; } return false; }
  drehen() {
    if (this.teil.form === 1) return;
    const max = Math.max(...this.teil.zellen.map(([x, y]) => Math.max(x, y)));
    const neu = this.teil.zellen.map(([x, y]) => [max - y, x]);
    for (const dx of [0, -1, 1, -2, 2]) if (this.passt(neu, this.teil.x + dx, this.teil.y)) { this.teil.zellen = neu; this.teil.x += dx; return; }
  }
  /** Ein Feld nach unten; am Boden festsetzen. true = festgesetzt. */
  fallen(): boolean {
    if (this.passt(this.teil.zellen, this.teil.x, this.teil.y + 1)) { this.teil.y++; return false; }
    for (const [cx, cy] of this.teil.zellen) { const fy = this.teil.y + cy; if (fy < 0) { this.vorbei = true; this.effekte.blitz(FARBE.rot, 0.6); this.effekte.wackeln(9, 0.5); return true; } this.feld[fy][this.teil.x + cx] = this.teil.form; }
    const voll = this.feld.map((r, i) => (r.every((c) => c !== null) ? i : -1)).filter((i) => i >= 0);
    if (voll.length) {
      // jede volle Reihe sprüht Funken in den Farben ihrer Kisten
      for (const y of voll) for (let x = 0; x < B; x++) this.effekte.funken(x * Z + Z / 2, y * Z + Z / 2, [FARBEN[this.feld[y][x] ?? 0], FARBE.weiss], 5, 170);
      this.effekte.zahl((B * Z) / 2, voll[0] * Z, `+${PUNKTE[voll.length] * this.stufe}`, FARBE.bier, 14 + voll.length * 4);
      if (voll.length >= 3) { this.effekte.blitz(FARBE.bier, 0.45); this.effekte.wackeln(4 + voll.length * 2, 0.4); }
      this.feld = [...Array.from({ length: voll.length }, () => Array(B).fill(null)), ...this.feld.filter((_, i) => !voll.includes(i))];
      this.reihen += voll.length;
      this.punkte += PUNKTE[voll.length] * this.stufe;
      this.stufe = 1 + Math.floor(this.reihen / 8);
    }
    this.neuesTeil();
    return true;
  }
  fallenLassen() {
    let n = 0; while (!this.fallen()) n++; this.punkte += n * 2;
    if (n > 2) this.effekte.wackeln(Math.min(5, 1.5 + n / 4), 0.18);
  }
  status() { return `Level ${this.stufe}, ${this.reihen} Reihen`; }

  schritt(dt: number, e: Eingabe) {
    if (this.vorbei) return;
    if (e.neu.hoch) this.drehen();
    if (e.neu.aktion) { this.fallenLassen(); return; }
    if (e.neu.links) { this.bewegen(-1); this.wiederholen = -0.18; }
    else if (e.neu.rechts) { this.bewegen(1); this.wiederholen = -0.18; }
    else if (e.links || e.rechts) { this.wiederholen += dt; while (this.wiederholen > 0.06) { this.wiederholen -= 0.06; this.bewegen(e.links ? -1 : 1); } }
    const [start, schritt] = jeStufe(this.stufeWahl, [1.05, 0.06], [0.8, 0.07], [0.55, 0.08]);
    const tempo = Math.max(0.06, start - (this.stufe - 1) * schritt);
    this.fall += dt * (e.runter ? 12 : 1);
    while (this.fall >= tempo && !this.vorbei) { this.fall -= tempo; if (e.runter) this.punkte += 1; this.fallen(); }
  }

  private kiste(g: CanvasRenderingContext2D, x: number, y: number, farbe: string, a = 1) {
    g.globalAlpha = a;
    g.fillStyle = farbe; kante(g, x + 1, y + 1, Z - 2, Z - 2, 5); g.fill();
    g.strokeStyle = "rgba(0,0,0,.45)"; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x + Z / 3, y + 5); g.lineTo(x + Z / 3, y + Z - 5); g.moveTo(x + (2 * Z) / 3, y + 5); g.lineTo(x + (2 * Z) / 3, y + Z - 5); g.stroke();
    g.globalAlpha = 1;
  }
  zeichnen(g: CanvasRenderingContext2D) {
    g.fillStyle = FARBE.grund; g.fillRect(0, 0, this.breite, this.hoehe);
    g.strokeStyle = "rgba(255,255,255,.07)"; g.lineWidth = 1;
    for (let x = 0; x <= B; x++) { g.beginPath(); g.moveTo(x * Z + 0.5, 0); g.lineTo(x * Z + 0.5, H * Z); g.stroke(); }
    for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) { const c = this.feld[y][x]; if (c !== null) this.kiste(g, x * Z, y * Z, FARBEN[c]); }
    if (!this.vorbei) {
      let gy = this.teil.y; while (this.passt(this.teil.zellen, this.teil.x, gy + 1)) gy++;
      for (const [cx, cy] of this.teil.zellen) if (gy + cy >= 0) { g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 2; g.strokeRect((this.teil.x + cx) * Z + 3, (gy + cy) * Z + 3, Z - 6, Z - 6); }
      for (const [cx, cy] of this.teil.zellen) if (this.teil.y + cy >= 0) this.kiste(g, (this.teil.x + cx) * Z, (this.teil.y + cy) * Z, FARBEN[this.teil.form]);
    }
    const sx = B * Z;
    g.fillStyle = "#141414"; g.fillRect(sx, 0, SEITE, this.hoehe);
    g.fillStyle = FARBE.rot; g.fillRect(sx, 0, 3, this.hoehe);
    text(g, "Nächste", sx + 16, 22, 13, FARBE.hellgrau);
    for (const [cx, cy] of FORMEN[this.naechste]) this.kiste(g, sx + 16 + cx * 22, 40 + cy * 22, FARBEN[this.naechste]);
    text(g, "Punkte", sx + 16, 130, 13, FARBE.hellgrau); text(g, String(this.punkte), sx + 16, 152, 22);
    text(g, "Reihen", sx + 16, 190, 13, FARBE.hellgrau); text(g, String(this.reihen), sx + 16, 212, 22);
    text(g, "Level", sx + 16, 250, 13, FARBE.hellgrau); text(g, String(this.stufe), sx + 16, 272, 22);
  }
}
