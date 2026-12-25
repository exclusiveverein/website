import { Effekte } from "./effekte";
import { FARBE, jeStufe, kante, klemm, text, type Automat, type Eingabe, type Stufe, type Zufall } from "./typen";

/**
 * Wespen-Abwehr: Die Wespen wollen ans Bier. Mit dem Korkenschießer unten links und rechts fahren und abwehren.
 * Bierdeckel-Stapel geben Deckung und gehen dabei kaputt. Ab und zu fliegt eine Hornisse oben vorbei.
 */
const B = 420, H = 480, SPALTEN = 8, ZEILEN = 4, WB = 30, WH = 20, ABST = 14;
type Wespe = { x: number; y: number; zeile: number; lebt: boolean };
type Schuss = { x: number; y: number; vy: number };

export class Wespen implements Automat {
  readonly breite = B;
  readonly hoehe = H;
  punkte = 0; vorbei = false; effekte = new Effekte();
  leben = 3; welle = 1;
  x = B / 2;
  wespen: Wespe[] = [];
  korken: Schuss | null = null;
  stachel: Schuss[] = [];
  deckung: { x: number; y: number }[] = [];
  hornisse: { x: number; vx: number } | null = null;
  private richtung = 1; private takt = 0; private flug = 0; private getroffen = 0; private abkuehlen = 0;
  private stachelRate: number; private marsch: number;
  constructor(private z: Zufall = Math.random, readonly stufeWahl: Stufe = "mittel") {
    [this.stachelRate, this.marsch, this.leben] = jeStufe(stufeWahl, [0.18, 1.25, 5], [0.3, 1, 3], [0.45, 0.8, 3]);
    this.welleStarten(); this.deckungBauen();
  }

  private welleStarten() {
    this.wespen = [];
    const start = 60 + Math.min(4, this.welle - 1) * 12;
    for (let r = 0; r < ZEILEN; r++) for (let c = 0; c < SPALTEN; c++) this.wespen.push({ x: 40 + c * (WB + ABST), y: start + r * (WH + 14), zeile: r, lebt: true });
    this.richtung = 1;
  }
  private deckungBauen() {
    this.deckung = [];
    for (const bx of [60, 180, 300]) for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) this.deckung.push({ x: bx + i * 10, y: H - 110 + j * 8 });
  }
  status() { return `${this.leben} Leben, Welle ${this.welle}`; }

  schritt(dt: number, e: Eingabe) {
    if (this.vorbei) return;
    if (this.getroffen > 0) { this.getroffen -= dt; return; }
    if (e.zeiger) this.x += klemm(e.zeiger.x - this.x, -380 * dt, 380 * dt);
    else this.x += ((e.rechts ? 1 : 0) - (e.links ? 1 : 0)) * 260 * dt;
    this.x = klemm(this.x, 20, B - 20);
    this.abkuehlen -= dt;
    if ((e.aktion || e.neu.aktion || e.zeiger) && !this.korken && this.abkuehlen <= 0) { this.korken = { x: this.x, y: H - 54, vy: -520 }; this.abkuehlen = 0.25; this.effekte.funken(this.x, H - 56, FARBE.bier, 4, 60, 0); }
    // Schwarm
    const lebende = this.wespen.filter((w) => w.lebt);
    const tempo = (0.55 - Math.min(0.42, (SPALTEN * ZEILEN - lebende.length) * 0.012 + (this.welle - 1) * 0.04)) * this.marsch;
    this.takt += dt;
    if (this.takt >= tempo) {
      this.takt = 0;
      const rechts = Math.max(...lebende.map((w) => w.x + WB)), links = Math.min(...lebende.map((w) => w.x));
      if ((this.richtung > 0 && rechts + 10 > B - 8) || (this.richtung < 0 && links - 10 < 8)) { this.richtung *= -1; for (const w of lebende) w.y += 14; }
      else for (const w of lebende) w.x += 10 * this.richtung;
      // Stachel
      const schuetzen = new Map<number, Wespe>();
      for (const w of lebende) { const k = Math.round(w.x); const alt = schuetzen.get(k); if (!alt || w.y > alt.y) schuetzen.set(k, w); }
      const liste = [...schuetzen.values()];
      if (liste.length && this.z() < this.stachelRate + this.welle * 0.05 && this.stachel.length < 2 + this.welle) {
        const w = liste[Math.floor(this.z() * liste.length)];
        this.stachel.push({ x: w.x + WB / 2, y: w.y + WH, vy: 170 + this.welle * 15 });
      }
    }
    this.flug += dt;
    if (this.flug > 14 && !this.hornisse) { this.flug = 0; this.hornisse = this.z() < 0.5 ? { x: -30, vx: 110 } : { x: B + 30, vx: -110 }; }
    if (this.hornisse) { this.hornisse.x += this.hornisse.vx * dt; if (this.hornisse.x < -40 || this.hornisse.x > B + 40) this.hornisse = null; }
    // Korken
    if (this.korken) {
      const k = this.korken; k.y += k.vy * dt;
      if (k.y < 24) this.korken = null;
      else {
        const w = lebende.find((w) => k.x >= w.x && k.x <= w.x + WB && k.y >= w.y && k.y <= w.y + WH);
        if (w) {
          w.lebt = false; this.korken = null; this.punkte += (ZEILEN - w.zeile) * 10;
          this.effekte.explosion(w.x + WB / 2, w.y + WH / 2, ["#ffd23f", "#111111", FARBE.weiss]); this.effekte.zahl(w.x + WB / 2, w.y, `+${(ZEILEN - w.zeile) * 10}`, "#ffd23f", 13);
        } else if (this.hornisse && Math.abs(k.x - this.hornisse.x) < 18 && k.y < 46) {
          const p = [50, 100, 150, 300][Math.floor(this.z() * 4)];
          this.punkte += p; this.effekte.explosion(this.hornisse.x, 36, [FARBE.rot, "#ffd23f", FARBE.weiss]); this.effekte.zahl(this.hornisse.x, 50, `+${p}`, FARBE.rot, 20); this.effekte.wackeln(4, 0.2);
          this.hornisse = null; this.korken = null;
        } else { const d = this.deckung.findIndex((d) => k.x >= d.x && k.x <= d.x + 10 && k.y >= d.y && k.y <= d.y + 8); if (d >= 0) { this.effekte.funken(this.deckung[d].x + 5, this.deckung[d].y + 4, "#8a5a2b", 6, 70); this.deckung.splice(d, 1); this.korken = null; } }
      }
    }
    // Stachel
    for (const s of this.stachel) s.y += s.vy * dt;
    this.stachel = this.stachel.filter((s) => {
      const d = this.deckung.findIndex((d) => s.x >= d.x && s.x <= d.x + 10 && s.y >= d.y && s.y <= d.y + 8);
      if (d >= 0) { this.deckung.splice(d, 1); return false; }
      if (s.y >= H - 56 && s.y <= H - 36 && Math.abs(s.x - this.x) < 16) { this.treffer(); return false; }
      return s.y < H;
    });
    // Wespen zerfressen die Deckung und erreichen das Bier
    for (const w of lebende) {
      this.deckung = this.deckung.filter((d) => !(d.x + 10 > w.x && d.x < w.x + WB && d.y + 8 > w.y && d.y < w.y + WH));
      if (w.y + WH >= H - 56) { this.leben = 0; this.vorbei = true; return; }
    }
    if (!this.wespen.some((w) => w.lebt)) { this.welle++; this.punkte += 200; this.welleStarten(); this.stachel = []; this.effekte.blitz("#ffd23f", 0.5); this.effekte.zahl(B / 2, H / 2, `Welle ${this.welle}`, FARBE.weiss, 30); }
  }
  private treffer() {
    this.leben--; this.getroffen = 1; this.stachel = []; if (this.leben <= 0) this.vorbei = true;
    this.effekte.funken(this.x, H - 44, [FARBE.rot, FARBE.weiss], 24, 180); this.effekte.blitz(FARBE.rot, 0.45); this.effekte.wackeln(8, 0.4);
  }

  zeichnen(g: CanvasRenderingContext2D) {
    g.fillStyle = FARBE.grund; g.fillRect(0, 0, B, H);
    g.fillStyle = "#141414"; g.fillRect(0, 0, B, 24);
    text(g, `Punkte ${this.punkte}`, 10, 13, 13);
    text(g, `${"♥".repeat(Math.max(0, this.leben))}  Welle ${this.welle}`, B - 10, 13, 13, FARBE.weiss, "right");
    for (const w of this.wespen) if (w.lebt) {
      // Körper gestreift, Flügel als Linien
      g.fillStyle = FARBE.bier; kante(g, w.x + 4, w.y + 4, WB - 8, WH - 6, 4); g.fill();
      g.fillStyle = FARBE.grund; for (let i = 1; i < 4; i++) g.fillRect(w.x + 4 + i * ((WB - 8) / 4), w.y + 4, 3, WH - 6);
      g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = 2; g.beginPath(); g.moveTo(w.x + WB / 2, w.y + 4); g.lineTo(w.x + 4, w.y - 2); g.moveTo(w.x + WB / 2, w.y + 4); g.lineTo(w.x + WB - 4, w.y - 2); g.stroke();
    }
    if (this.hornisse) { const hx = this.hornisse.x; g.fillStyle = FARBE.rot; kante(g, hx - 16, 30, 32, 14, 5); g.fill(); g.fillStyle = FARBE.grund; g.fillRect(hx - 4, 30, 3, 14); g.fillRect(hx + 5, 30, 3, 14); }
    g.fillStyle = "#c79a3a"; for (const d of this.deckung) g.fillRect(d.x, d.y, 9, 7);
    g.fillStyle = FARBE.weiss; if (this.korken) g.fillRect(this.korken.x - 2, this.korken.y - 6, 4, 10);
    g.fillStyle = FARBE.rot; for (const s of this.stachel) { g.beginPath(); g.moveTo(s.x, s.y + 8); g.lineTo(s.x - 3, s.y); g.lineTo(s.x + 3, s.y); g.closePath(); g.fill(); }
    // Korkenschießer: Glas mit Schaum
    if (this.getroffen <= 0 || Math.floor(this.getroffen * 10) % 2) {
      g.fillStyle = FARBE.bier; kante(g, this.x - 12, H - 52, 24, 20, 4); g.fill();
      g.fillStyle = FARBE.weiss; g.fillRect(this.x - 12, H - 56, 24, 6); g.fillRect(this.x - 2, H - 62, 4, 8);
    }
    g.fillStyle = FARBE.rot; g.fillRect(0, H - 28, B, 2);
  }
}
