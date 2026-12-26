import { Effekte } from "./effekte";
import { FARBE, jeStufe, kante, text, type Automat, type Eingabe, type Stufe, type Zufall } from "./typen";

/**
 * Kellerlabyrinth: rundenbasiertes Erkunden in fünf Kellergeschossen. Jede Bewegung ist ein Zug, danach ziehen die Viecher.
 * Ganz unten wartet das goldene Fass, bewacht vom Fassgeist. Karten werden jedes Mal neu ausgewürfelt.
 */
const W = 30, H = 20, Z = 16, LEISTE = 44, TIEFE = 5;
type Viech = { x: number; y: number; art: number; lp: number };
type Ding = { x: number; y: number; art: "gold" | "brezel" | "krug" | "fass"; wert: number };
// der/die für die Meldungen: „Du triffst den Kellergeist“, „Die Ratte beißt dich“
const ARTEN = [
  { name: "Ratte", der: "die", den: "die", tut: "beißt", zeichen: "r", lp: 3, schaden: 2, ep: 2, farbe: "#bfbfbf" },
  { name: "Spinne", der: "die", den: "die", tut: "beißt", zeichen: "s", lp: 5, schaden: 3, ep: 4, farbe: "#ff8a65" },
  { name: "Kellergeist", der: "der", den: "den", tut: "erwischt", zeichen: "g", lp: 8, schaden: 4, ep: 7, farbe: "#b18cff" },
  { name: "Fassgeist", der: "der", den: "den", tut: "erwischt", zeichen: "F", lp: 18, schaden: 5, ep: 30, farbe: FARBE.rot },
];
const gross = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export class Keller implements Automat {
  readonly breite = W * Z;
  readonly hoehe = H * Z + LEISTE;
  punkte = 0; vorbei = false; gewonnen = false; effekte = new Effekte();
  tiefe = 1; lp = 16; maxLp = 16; angriff = 3; ep = 0; stufe = 1; gold = 0; erlegt = 0;
  karte: number[][] = []; // 0 Wand, 1 Boden, 2 Treppe
  gesehen: boolean[][] = []; sicht: boolean[][] = [];
  x = 0; y = 0;
  viecher: Viech[] = []; dinge: Ding[] = [];
  meldungen: string[] = [];
  private halten = 0;
  /** koeder: das goldene Fass rollt immer wieder davon, der Fassgeist ist nicht zu besiegen (für die öffentliche Fehlerseite). */
  constructor(private z: Zufall = Math.random, readonly stufeWahl: Stufe = "mittel", readonly koeder = false) {
    this.maxLp = this.lp = jeStufe(stufeWahl, 22, 16, 12);
    this.geschoss();
  }

  private zw(a: number, b: number) { return a + Math.floor(this.z() * (b - a + 1)); }
  melden(t: string) { this.meldungen = [...this.meldungen, t].slice(-3); }
  status() { return `Geschoss ${this.tiefe}, ${this.lp}/${this.maxLp} LP`; }

  /** Räume würfeln und der Reihe nach mit Gängen verbinden, damit alles erreichbar ist. */
  geschoss() {
    this.karte = Array.from({ length: H }, () => Array(W).fill(0));
    const raeume: { x: number; y: number; b: number; h: number }[] = [];
    for (let v = 0; v < 200 && raeume.length < 8; v++) {
      const b = this.zw(4, 8), h = this.zw(3, 5), x = this.zw(1, W - b - 2), y = this.zw(1, H - h - 2);
      if (raeume.some((r) => x <= r.x + r.b + 1 && x + b + 1 >= r.x && y <= r.y + r.h + 1 && y + h + 1 >= r.y)) continue;
      raeume.push({ x, y, b, h });
    }
    for (const r of raeume) for (let yy = r.y; yy < r.y + r.h; yy++) for (let xx = r.x; xx < r.x + r.b; xx++) this.karte[yy][xx] = 1;
    const mitte = (r: (typeof raeume)[number]) => [r.x + Math.floor(r.b / 2), r.y + Math.floor(r.h / 2)];
    for (let i = 1; i < raeume.length; i++) {
      const [ax, ay] = mitte(raeume[i - 1]), [bx, by] = mitte(raeume[i]);
      const erstWaagerecht = this.z() < 0.5;
      for (let xx = Math.min(ax, bx); xx <= Math.max(ax, bx); xx++) this.karte[erstWaagerecht ? ay : by][xx] = 1;
      for (let yy = Math.min(ay, by); yy <= Math.max(ay, by); yy++) this.karte[yy][erstWaagerecht ? bx : ax] = 1;
    }
    const [sx, sy] = mitte(raeume[0]);
    this.x = sx; this.y = sy;
    const letzter = raeume[raeume.length - 1], [lx, ly] = mitte(letzter);
    this.dinge = []; this.viecher = [];
    if (this.tiefe < TIEFE) this.karte[ly][lx] = 2;
    else { this.dinge.push({ x: lx, y: ly, art: "fass", wert: 2000 }); this.viecher.push({ x: Math.max(letzter.x, lx - 1), y: ly, art: 3, lp: this.koeder ? 9999 : jeStufe(this.stufeWahl, 22, 30, 40) }); }
    const frei = () => { for (let v = 0; v < 500; v++) { const r = raeume[this.zw(1, raeume.length - 1)], xx = this.zw(r.x, r.x + r.b - 1), yy = this.zw(r.y, r.y + r.h - 1); if (this.karte[yy][xx] === 1 && !this.belegt(xx, yy) && !this.dinge.some((d) => d.x === xx && d.y === yy)) return [xx, yy]; } return null; };
    for (let i = 0; i < Math.round((2 + this.tiefe * 2) * jeStufe(this.stufeWahl, 0.7, 1, 1.3)); i++) { const p = frei(); if (p) { const art = Math.min(2, Math.floor(this.z() * (1 + this.tiefe * 0.6))); this.viecher.push({ x: p[0], y: p[1], art, lp: ARTEN[art].lp }); } }
    for (let i = 0; i < this.zw(3, 5); i++) { const p = frei(); if (p) this.dinge.push({ x: p[0], y: p[1], art: "gold", wert: this.zw(5, 15) * this.tiefe }); }
    for (let i = 0; i < jeStufe(this.stufeWahl, 3, 2, 1); i++) { const p = frei(); if (p) this.dinge.push({ x: p[0], y: p[1], art: "brezel", wert: 6 }); }
    if (this.z() < 0.6) { const p = frei(); if (p) this.dinge.push({ x: p[0], y: p[1], art: "krug", wert: 3 }); }
    this.gesehen = Array.from({ length: H }, () => Array(W).fill(false));
    this.sehen();
    this.melden(this.tiefe === 1 ? "Du steigst in den Keller. Finde die Treppe nach unten." : this.tiefe === TIEFE ? "Ganz unten. Irgendwo hier steht das goldene Fass." : `Geschoss ${this.tiefe}.`);
  }
  belegt(x: number, y: number) { return this.viecher.some((v) => v.x === x && v.y === y); }
  private frei(x: number, y: number) { return x >= 0 && y >= 0 && x < W && y < H && this.karte[y][x] !== 0; }
  sichtlinie(ax: number, ay: number, bx: number, by: number) {
    let x = ax, y = ay; const dx = Math.abs(bx - ax), dy = -Math.abs(by - ay), sx = ax < bx ? 1 : -1, sy = ay < by ? 1 : -1; let f = dx + dy;
    while (!(x === bx && y === by)) {
      if (!(x === ax && y === ay) && this.karte[y][x] === 0) return false;
      const f2 = 2 * f; if (f2 >= dy) { f += dy; x += sx; } if (f2 <= dx) { f += dx; y += sy; }
    }
    return true;
  }
  private sehen() {
    this.sicht = Array.from({ length: H }, () => Array(W).fill(false));
    for (let yy = Math.max(0, this.y - 7); yy <= Math.min(H - 1, this.y + 7); yy++) for (let xx = Math.max(0, this.x - 7); xx <= Math.min(W - 1, this.x + 7); xx++) {
      if ((xx - this.x) ** 2 + (yy - this.y) ** 2 <= 49 && this.sichtlinie(this.x, this.y, xx, yy)) { this.sicht[yy][xx] = true; this.gesehen[yy][xx] = true; }
    }
  }

  /** Ein Zug des Spielers: dx/dy = 0 heißt warten. */
  zug(dx: number, dy: number) {
    if (this.vorbei) return;
    const nx = this.x + dx, ny = this.y + dy;
    const v = this.viecher.find((q) => q.x === nx && q.y === ny);
    if ((dx || dy) && v) {
      const s = this.zw(1, this.angriff), a = ARTEN[v.art];
      v.lp -= s;
      const vx = v.x * Z + Z / 2, vy = v.y * Z + Z / 2;
      this.effekte.funken(vx, vy, [FARBE.weiss, FARBE.rot], v.lp <= 0 ? 18 : 7, v.lp <= 0 ? 120 : 70, 80);
      this.effekte.zahl(vx, vy - 8, `-${s}`, FARBE.weiss, 12);
      if (v.lp <= 0) {
        this.viecher = this.viecher.filter((q) => q !== v); this.erlegt++; this.punkte += 10 * (v.art + 1); this.ep += a.ep;
        this.melden(`Du triffst ${a.den} ${a.name} (${s}), erledigt.`);
        while (this.ep >= this.stufe * 10) { this.ep -= this.stufe * 10; this.stufe++; this.maxLp += 4; this.angriff++; this.lp = this.maxLp; this.melden(`Level ${this.stufe}: mehr Kraft und Lebenspunkte.`); this.effekte.blitz(FARBE.bier, 0.5); this.effekte.zahl(this.x * Z + Z / 2, this.y * Z - 6, `Level ${this.stufe}`, FARBE.bier, 16); }
      } else this.melden(`Du triffst ${a.den} ${a.name} (${s}).`);
    } else if ((dx || dy) && !this.frei(nx, ny)) {
      // Gegen die Wand kostet keinen Zug, die Viecher bleiben stehen
      if (this.meldungen.at(-1) !== "Da ist eine Wand.") this.melden("Da ist eine Wand.");
      return;
    } else if ((dx || dy) && this.frei(nx, ny)) {
      this.x = nx; this.y = ny;
      const d = this.dinge.find((q) => q.x === nx && q.y === ny && !(q.art === "brezel" && this.lp >= this.maxLp));
      if (!d && this.dinge.some((q) => q.x === nx && q.y === ny)) this.melden("Du bist satt, die Brezel bleibt liegen.");
      if (d) {
        this.dinge = this.dinge.filter((q) => q !== d);
        const dx2 = nx * Z + Z / 2, dy2 = ny * Z + Z / 2;
        if (d.art === "gold") { this.gold += d.wert; this.punkte += d.wert; this.melden(`${d.wert} Gulden gefunden.`); this.effekte.funken(dx2, dy2, [FARBE.bier, "#ffd23f"], 12, 90); this.effekte.zahl(dx2, dy2 - 8, `+${d.wert}`, FARBE.bier, 13); }
        if (d.art === "brezel") { this.lp = Math.min(this.maxLp, this.lp + d.wert); this.melden("Eine Brezel. Lecker."); this.effekte.zahl(dx2, dy2 - 8, `+${d.wert} LP`, FARBE.gruen, 12); }
        if (d.art === "krug") { this.maxLp += d.wert; this.lp += d.wert; this.melden("Ein Krug Bier. Du fühlst dich stärker."); this.effekte.funken(dx2, dy2, FARBE.gruen, 10, 80); }
        if (d.art === "fass" && this.koeder) {
          // Das Fass rollt in eine andere Ecke, und ein neuer Geist taucht auf
          let ziel: number[] | null = null;
          for (let v = 0; v < 400 && !ziel; v++) { const xx = this.zw(1, W - 2), yy = this.zw(1, H - 2); if (this.karte[yy][xx] === 1 && Math.abs(xx - nx) + Math.abs(yy - ny) > 12 && !this.belegt(xx, yy)) ziel = [xx, yy]; }
          if (ziel) { this.dinge.push({ ...d, x: ziel[0], y: ziel[1] }); this.viecher.push({ x: ziel[0], y: ziel[1], art: 2, lp: ARTEN[2].lp }); }
          else this.dinge.push(d);
          this.punkte += 25; this.melden("Fast! Das goldene Fass rollt davon, irgendwo anders hin."); this.effekte.funken(dx2, dy2, ["#ffd23f", FARBE.bier, FARBE.weiss], 30, 200); this.effekte.wackeln(5, 0.3);
        } else if (d.art === "fass") { this.punkte += d.wert; this.gewonnen = true; this.vorbei = true; this.melden("Das goldene Fass gehört dir!"); for (let i = 0; i < 5; i++) this.effekte.explosion(dx2 + (i - 2) * 30, dy2 - (i % 2) * 20, ["#ffd23f", FARBE.bier, FARBE.weiss]); this.effekte.blitz("#ffd23f", 0.8); return; }
      }
      if (this.karte[ny][nx] === 2) { this.tiefe++; this.punkte += 100; this.geschoss(); this.effekte.blitz(FARBE.weiss, 0.4); this.halten = -0.6; return; }
    }
    this.viecherZiehen();
    this.sehen();
  }
  private viecherZiehen() {
    for (const v of this.viecher) {
      const a = ARTEN[v.art], abst = Math.abs(v.x - this.x) + Math.abs(v.y - this.y);
      if (abst === 1) {
        const s = this.zw(1, a.schaden); this.lp -= s; this.melden(`${gross(a.der)} ${a.name} ${a.tut} dich (${s}).`);
        this.effekte.blitz(FARBE.rot, 0.3); this.effekte.wackeln(3 + s, 0.25); this.effekte.zahl(this.x * Z + Z / 2, this.y * Z - 4, `-${s}`, FARBE.rot, 13);
        if (this.lp <= 0) { this.lp = 0; this.vorbei = true; this.melden(`${gross(a.der)} ${a.name} war zu viel. Vorbei.`); return; }
        continue;
      }
      if (abst > 11 || !this.sichtlinie(v.x, v.y, this.x, this.y)) {
        if (this.z() < 0.3) { const [dx, dy] = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(this.z() * 4)]; if (this.frei(v.x + dx, v.y + dy) && !this.belegt(v.x + dx, v.y + dy) && !(v.x + dx === this.x && v.y + dy === this.y)) { v.x += dx; v.y += dy; } }
        continue;
      }
      // nur gerade Schritte, zuerst in der Richtung mit dem größeren Abstand
      const wx = [Math.sign(this.x - v.x), 0], wy = [0, Math.sign(this.y - v.y)];
      const schritte = Math.abs(this.x - v.x) >= Math.abs(this.y - v.y) ? [wx, wy] : [wy, wx];
      for (const [dx, dy] of schritte) {
        if (!dx && !dy) continue;
        const nx = v.x + dx, ny = v.y + dy;
        if (this.frei(nx, ny) && !this.belegt(nx, ny) && !(nx === this.x && ny === this.y)) { v.x = nx; v.y = ny; break; }
      }
    }
  }

  schritt(dt: number, e: Eingabe) {
    if (this.vorbei) return;
    const n = e.neu;
    if (n.hoch) { this.zug(0, -1); this.halten = Math.min(this.halten, -0.25); return; }
    if (n.runter) { this.zug(0, 1); this.halten = Math.min(this.halten, -0.25); return; }
    if (n.links) { this.zug(-1, 0); this.halten = Math.min(this.halten, -0.25); return; }
    if (n.rechts) { this.zug(1, 0); this.halten = Math.min(this.halten, -0.25); return; }
    if (n.aktion) { this.zug(0, 0); return; }
    if (e.hoch || e.runter || e.links || e.rechts) {
      this.halten += dt;
      if (this.halten > 0.12) { this.halten = 0; this.zug(e.links ? -1 : e.rechts ? 1 : 0, e.hoch ? -1 : e.runter ? 1 : 0); }
    }
  }

  zeichnen(g: CanvasRenderingContext2D) {
    g.fillStyle = FARBE.grund; g.fillRect(0, 0, this.breite, this.hoehe);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!this.gesehen[y][x]) continue;
      const hell = this.sicht[y][x], t = this.karte[y][x];
      if (t === 0) { g.fillStyle = hell ? "#4a4a4a" : "#222"; g.fillRect(x * Z, y * Z, Z, Z); }
      else if (t === 2) text(g, ">", x * Z + Z / 2, y * Z + Z / 2 + 1, 15, hell ? FARBE.weiss : "#777", "center", 900);
      else { g.fillStyle = hell ? "#6a6a6a" : "#333"; g.fillRect(x * Z + 7, y * Z + 7, 2, 2); }
    }
    for (const d of this.dinge) if (this.sicht[d.y][d.x]) {
      const cx = d.x * Z + Z / 2, cy = d.y * Z + Z / 2 + 1;
      if (d.art === "gold") text(g, "$", cx, cy, 14, FARBE.bier, "center", 900);
      if (d.art === "brezel") text(g, "%", cx, cy, 14, "#c79a3a", "center", 900);
      if (d.art === "krug") text(g, "!", cx, cy, 15, FARBE.weiss, "center", 900);
      if (d.art === "fass") { g.fillStyle = FARBE.bier; kante(g, d.x * Z + 2, d.y * Z + 2, Z - 4, Z - 4, 3); g.fill(); }
    }
    for (const v of this.viecher) if (this.sicht[v.y][v.x]) text(g, ARTEN[v.art].zeichen, v.x * Z + Z / 2, v.y * Z + Z / 2 + 1, 15, ARTEN[v.art].farbe, "center", 900);
    g.fillStyle = FARBE.rot; kante(g, this.x * Z + 1, this.y * Z + 1, Z - 2, Z - 2, 3); g.fill();
    text(g, "@", this.x * Z + Z / 2, this.y * Z + Z / 2 + 1, 12, FARBE.weiss, "center", 900);
    const ly = H * Z;
    g.fillStyle = "#141414"; g.fillRect(0, ly, this.breite, LEISTE);
    text(g, `Geschoss ${this.tiefe}/${TIEFE}  LP ${this.lp}/${this.maxLp}  Level ${this.stufe}  Gulden ${this.gold}`, 8, ly + 11, 12);
    text(g, this.meldungen[this.meldungen.length - 1] ?? "", 8, ly + 31, 12, FARBE.hellgrau, "left", 600);
    g.fillStyle = this.lp / this.maxLp < 0.3 ? FARBE.rot : FARBE.gruen; g.fillRect(this.breite - 108, ly + 6, (100 * this.lp) / this.maxLp, 8);
    g.strokeStyle = FARBE.weiss; g.lineWidth = 1; g.strokeRect(this.breite - 108.5, ly + 5.5, 101, 9);
  }
}
