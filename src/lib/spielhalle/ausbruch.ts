import { Effekte } from "./effekte";
import { FARBE, jeStufe, kante, klemm, text, type Automat, type Eingabe, type Stufe, type Zufall } from "./typen";

/** Kronkorken-Ausbruch: mit dem Brett den Kronkorken gegen die Kistenwand spielen, bis alle Kisten weg sind. */
const B = 400, H = 480, KB = 46, KH = 18, OBEN = 56, R = 7;
const REIHEN = [FARBE.rot, "#ff4d2e", FARBE.bier, "#ffd23f", "#d9d9d9", FARBE.dunkelrot];
const MUSTER: string[][] = [
  ["########", "########", "########", "########", "########", "########"],
  ["#.####.#", "########", "##.##.##", "########", "#.####.#", "########"],
  ["########", "#......#", "#.####.#", "#.####.#", "#......#", "########"],
  ["##....##", "###..###", "########", "########", "###..###", "##....##"],
];

export class Ausbruch implements Automat {
  readonly breite = B;
  readonly hoehe = H;
  punkte = 0; vorbei = false; effekte = new Effekte();
  leben = 3; stufe = 1;
  brett = B / 2;
  ball = { x: B / 2, y: H - 60, vx: 0, vy: 0 };
  klebt = true;
  kisten: { x: number; y: number; reihe: number; harte: number }[] = [];
  readonly brettBreite: number; private tempo: number;
  constructor(private z: Zufall = Math.random, readonly stufeWahl: Stufe = "mittel") {
    [this.brettBreite, this.tempo, this.leben] = jeStufe(stufeWahl, [92, 250, 5], [70, 300, 3], [54, 350, 3]);
    this.aufbauen();
  }

  private aufbauen() {
    const m = MUSTER[(this.stufe - 1) % MUSTER.length];
    this.kisten = [];
    m.forEach((zeile, r) => [...zeile].forEach((c, k) => { if (c === "#") this.kisten.push({ x: 8 + k * (KB + 2), y: OBEN + r * (KH + 4), reihe: r, harte: this.stufe > 2 && r === 0 ? 2 : 1 }); }));
    this.klebt = true;
  }
  status() { return `${this.leben} Leben, Level ${this.stufe}`; }

  schritt(dt: number, e: Eingabe) {
    if (this.vorbei) return;
    if (e.zeiger) this.brett += klemm(e.zeiger.x - this.brett, -700 * dt, 700 * dt);
    else this.brett += ((e.rechts ? 1 : 0) - (e.links ? 1 : 0)) * 420 * dt;
    this.brett = klemm(this.brett, this.brettBreite / 2, B - this.brettBreite / 2);
    const b = this.ball;
    if (this.klebt) {
      b.x = this.brett; b.y = H - 40 - R;
      if (e.neu.aktion || e.neu.hoch) {
        const v = this.tempo + (this.stufe - 1) * 30, w = (this.z() - 0.5) * 0.8;
        b.vx = Math.sin(w) * v; b.vy = -Math.cos(w) * v; this.klebt = false;
      }
      return;
    }
    // in kleinen Teilschritten, damit der Korken nicht durch Kisten tunnelt
    const n = Math.ceil((Math.hypot(b.vx, b.vy) * dt) / 4);
    for (let k = 0; k < n && !this.klebt; k++) this.teilschritt(dt / n);
  }

  private teilschritt(dt: number) {
    const b = this.ball;
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x < R) { b.x = R; b.vx = Math.abs(b.vx); }
    if (b.x > B - R) { b.x = B - R; b.vx = -Math.abs(b.vx); }
    if (b.y < OBEN - 24 + R) { b.y = OBEN - 24 + R; b.vy = Math.abs(b.vy); }
    const by = H - 40;
    if (b.vy > 0 && b.y + R >= by && b.y + R <= by + 12 && Math.abs(b.x - this.brett) <= this.brettBreite / 2 + R) {
      const versatz = (b.x - this.brett) / (this.brettBreite / 2), v = Math.min(620, Math.hypot(b.vx, b.vy) * 1.01);
      b.vx = Math.sin(versatz * 1.05) * v; b.vy = -Math.cos(versatz * 1.05) * v; b.y = by - R;
      this.effekte.funken(b.x, by, FARBE.weiss, 5, 70, 120);
    }
    if (b.y > H + R) {
      this.leben--; this.klebt = true;
      this.effekte.blitz(FARBE.rot, 0.4); this.effekte.wackeln(7, 0.35);
      if (this.leben <= 0) this.vorbei = true;
      return;
    }
    for (const k of this.kisten) {
      if (b.x + R < k.x || b.x - R > k.x + KB || b.y + R < k.y || b.y - R > k.y + KH) continue;
      const ueberX = Math.min(b.x + R - k.x, k.x + KB - (b.x - R)), ueberY = Math.min(b.y + R - k.y, k.y + KH - (b.y - R));
      if (ueberX < ueberY) b.vx = -b.vx; else b.vy = -b.vy;
      k.harte--;
      const mx = k.x + KB / 2, my = k.y + KH / 2;
      if (k.harte <= 0) {
        this.kisten = this.kisten.filter((x) => x !== k); this.punkte += (6 - k.reihe) * 10;
        this.effekte.funken(mx, my, [REIHEN[k.reihe], FARBE.weiss], 14, 150); this.effekte.zahl(mx, my, `+${(6 - k.reihe) * 10}`, "#ffd23f", 13);
      } else { this.punkte += 5; this.effekte.funken(mx, my, FARBE.weiss, 6, 90); }
      if (!this.kisten.length) { this.stufe++; this.punkte += 500; this.aufbauen(); this.effekte.blitz(FARBE.bier, 0.6); this.effekte.zahl(B / 2, H / 2, "+500", FARBE.bier, 30); }
      break;
    }
  }

  zeichnen(g: CanvasRenderingContext2D) {
    g.fillStyle = FARBE.grund; g.fillRect(0, 0, B, H);
    g.fillStyle = "#141414"; g.fillRect(0, 0, B, OBEN - 24);
    text(g, `Punkte ${this.punkte}`, 10, 16, 13);
    text(g, `${"♥".repeat(Math.max(0, this.leben))}  Level ${this.stufe}`, B - 10, 16, 13, FARBE.weiss, "right");
    for (const k of this.kisten) {
      g.fillStyle = REIHEN[k.reihe]; kante(g, k.x, k.y, KB, KH, 5); g.fill();
      g.strokeStyle = "rgba(0,0,0,.4)"; g.lineWidth = 2;
      g.beginPath(); g.moveTo(k.x + KB / 3, k.y + 3); g.lineTo(k.x + KB / 3, k.y + KH - 3); g.moveTo(k.x + (2 * KB) / 3, k.y + 3); g.lineTo(k.x + (2 * KB) / 3, k.y + KH - 3); g.stroke();
      if (k.harte > 1) { g.strokeStyle = FARBE.weiss; g.strokeRect(k.x + 2, k.y + 2, KB - 4, KH - 4); }
    }
    g.fillStyle = FARBE.weiss; kante(g, this.brett - this.brettBreite / 2, H - 40, this.brettBreite, 10, 4); g.fill();
    // Kronkorken: gezackter Rand
    const b = this.ball;
    g.fillStyle = FARBE.bier; g.beginPath();
    for (let i = 0; i < 16; i++) { const w = (i / 16) * Math.PI * 2, r = i % 2 ? R : R - 2; g.lineTo(b.x + Math.cos(w) * r, b.y + Math.sin(w) * r); }
    g.closePath(); g.fill();
    if (this.klebt && !this.vorbei) text(g, "Leertaste oder Tippen zum Abspielen", B / 2, H - 14, 12, FARBE.hellgrau, "center", 600);
  }
}
