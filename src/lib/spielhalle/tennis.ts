import { Effekte } from "./effekte";
import { FARBE, jeStufe, klemm, text, type Automat, type Eingabe, type Stufe, type Zufall } from "./typen";

/** Bierdeckel-Tennis: du links, der Wirt rechts. Wer zuerst 7 Punkte hat, gewinnt. */
const B = 480, H = 320, SCHLAEGER = 64, DICKE = 10, R = 8, ZIEL = 7;

export class Tennis implements Automat {
  readonly breite = B;
  readonly hoehe = H;
  punkte = 0; vorbei = false; effekte = new Effekte();
  ich = H / 2; wirt = H / 2; meins = 0; seins = 0;
  ball = { x: B / 2, y: H / 2, vx: 0, vy: 0 };
  warten = 1;
  private schlaege = 0; private daneben = 0;
  private wirtTempo: number; private streuung: number; private start: number;
  constructor(private z: Zufall = Math.random, readonly stufeWahl: Stufe = "mittel") {
    [this.wirtTempo, this.streuung, this.start] = jeStufe(stufeWahl, [195, 2.0, 200], [250, 1.5, 230], [320, 0.9, 270]);
    this.aufschlag(1);
  }

  private aufschlag(richtung: number) {
    this.ball = { x: B / 2, y: H / 2, vx: 0, vy: 0 };
    this.warten = 0.9;
    const w = (this.z() - 0.5) * 0.8;
    const v = this.start ?? 230;
    this.naechsterAufschlag = { vx: Math.cos(w) * v * richtung, vy: Math.sin(w) * v };
  }
  private naechsterAufschlag = { vx: 230, vy: 0 };
  status() { return `${this.meins} : ${this.seins}`; }

  schritt(dt: number, e: Eingabe) {
    if (this.vorbei) return;
    // Schläger: Pfeiltasten oder Finger
    if (e.zeiger) this.ich += klemm(e.zeiger.y - this.ich, -520 * dt, 520 * dt);
    else this.ich += ((e.runter ? 1 : 0) - (e.hoch ? 1 : 0)) * 380 * dt;
    this.ich = klemm(this.ich, SCHLAEGER / 2, H - SCHLAEGER / 2);
    // Der Wirt folgt dem Ball erst ab der Mitte und zielt etwas daneben
    const ziel = this.ball.vx > 0 && this.ball.x > B * 0.4 ? this.ball.y + this.daneben : H / 2;
    const tempo = this.wirtTempo + Math.min(60, this.schlaege * 2);
    this.wirt += klemm(ziel - this.wirt, -tempo * dt, tempo * dt);
    this.wirt = klemm(this.wirt, SCHLAEGER / 2, H - SCHLAEGER / 2);
    if (this.warten > 0) { this.warten -= dt; if (this.warten <= 0) { this.ball.vx = this.naechsterAufschlag.vx; this.ball.vy = this.naechsterAufschlag.vy; } return; }
    const b = this.ball;
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (Math.hypot(b.vx, b.vy) > 330) this.effekte.funken(b.x, b.y, FARBE.bier, 1, 8, 0); // Schweif bei schnellen Bällen
    if (b.y < R) { b.y = R; b.vy = Math.abs(b.vy); }
    if (b.y > H - R) { b.y = H - R; b.vy = -Math.abs(b.vy); }
    const treffen = (sx: number, sy: number, richtung: number) => {
      if (Math.abs(b.y - sy) <= SCHLAEGER / 2 + R) {
        const versatz = (b.y - sy) / (SCHLAEGER / 2);
        const v = Math.min(680, Math.hypot(b.vx, b.vy) * 1.07);
        const w = versatz * 1.0;
        b.vx = Math.cos(w) * v * richtung; b.vy = Math.sin(w) * v;
        b.x = sx + richtung * (DICKE / 2 + R + 1);
        this.schlaege++;
        this.effekte.funken(b.x, b.y, [FARBE.bier, FARBE.weiss], 10 + Math.min(14, this.schlaege), 120 + v / 4, 0);
        if (v > 520) this.effekte.wackeln(3, 0.12);
        return true;
      }
      return false;
    };
    if (b.vx < 0 && b.x - R <= 24 + DICKE / 2 && b.x > 10) { if (treffen(24, this.ich, 1)) { this.punkte += 10; this.daneben = (this.z() - 0.5) * SCHLAEGER * this.streuung; } }
    if (b.vx > 0 && b.x + R >= B - 24 - DICKE / 2 && b.x < B - 10) treffen(B - 24, this.wirt, -1);
    if (b.x < -R) { this.seins++; this.effekte.blitz(FARBE.rot, 0.35); this.effekte.wackeln(6, 0.3); this.aufschlag(1); }
    if (b.x > B + R) { this.meins++; this.punkte += 100; this.effekte.explosion(B - 30, klemm(b.y, 30, H - 30)); this.effekte.zahl(B - 70, klemm(b.y, 40, H - 40), "+100"); this.aufschlag(-1); }
    if (this.meins >= ZIEL || this.seins >= ZIEL) {
      this.vorbei = true;
      if (this.meins >= ZIEL) { this.punkte += 500 + (ZIEL - this.seins) * 50; for (let i = 0; i < 6; i++) this.effekte.explosion(60 + i * 70, 60 + (i % 3) * 90); this.effekte.blitz(FARBE.bier, 0.6); }
    }
  }

  zeichnen(g: CanvasRenderingContext2D) {
    g.fillStyle = "#0b2a14"; g.fillRect(0, 0, B, H);
    g.fillStyle = FARBE.grund; g.fillRect(4, 4, B - 8, H - 8);
    g.strokeStyle = "rgba(255,255,255,.25)"; g.setLineDash([8, 10]); g.lineWidth = 3;
    g.beginPath(); g.moveTo(B / 2, 10); g.lineTo(B / 2, H - 10); g.stroke(); g.setLineDash([]);
    text(g, String(this.meins), B / 2 - 40, 34, 34, FARBE.weiss, "center", 800);
    text(g, String(this.seins), B / 2 + 40, 34, 34, FARBE.weiss, "center", 800);
    text(g, "Du", 40, H - 16, 12, FARBE.hellgrau, "left");
    text(g, "Wirt", B - 40, H - 16, 12, FARBE.hellgrau, "right");
    g.fillStyle = FARBE.rot; g.fillRect(24 - DICKE / 2, this.ich - SCHLAEGER / 2, DICKE, SCHLAEGER);
    g.fillStyle = FARBE.weiss; g.fillRect(B - 24 - DICKE / 2, this.wirt - SCHLAEGER / 2, DICKE, SCHLAEGER);
    // Bierdeckel: runde Scheibe mit Rand
    const b = this.ball;
    g.fillStyle = FARBE.bier; g.beginPath(); g.arc(b.x, b.y, R, 0, Math.PI * 2); g.fill();
    g.strokeStyle = FARBE.weiss; g.lineWidth = 2; g.beginPath(); g.arc(b.x, b.y, R - 3, 0, Math.PI * 2); g.stroke();
  }
}
