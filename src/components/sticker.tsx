"use client";
import { useEffect, useRef, useState } from "react";
import { Bestaetigen } from "@/components/ui/bestaetigen";
import { Button } from "@/components/ui/button";
import { logEintragen } from "@/lib/log";
import { db } from "@/lib/supabase";
import { cn } from "@/lib/utils";

/* Sticker im Chat: Nachrichten der Form ⟦s:std/<id>⟧ (fest eingebaut) oder ⟦s:eigen/<datei>⟧ (Storage galerie/sticker). */
const MUSTER = /^⟦s:(std|eigen)\/([\w.-]+)⟧$/;
export const stickerText = (art: "std" | "eigen", id: string) => `⟦s:${art}/${id}⟧`;
export function stickerAus(text: string) {
  const m = MUSTER.exec(text.trim());
  return m ? { art: m[1] as "std" | "eigen", id: m[2] } : null;
}
/** Nur Emojis (bis zu drei), dann wird die Nachricht groß gezeigt. */
export const nurEmoji = (t: string) => /^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|️|‍|\s)+$/u.test(t) && [...t.replace(/\s/g, "").matchAll(/\p{Extended_Pictographic}/gu)].length <= 3;

const bucket = () => db.storage.from("galerie");
const ORDNER = "sticker";

/* ---------- Signierte Adressen der eigenen Sticker, für eine Stunde zwischengespeichert ---------- */
const urls = new Map<string, { url: string; bis: number }>();
export async function stickerUrls(dateien: string[]): Promise<Record<string, string>> {
  const jetzt = Date.now();
  const fehlen = [...new Set(dateien)].filter((d) => !urls.has(d) || urls.get(d)!.bis < jetzt);
  if (fehlen.length) {
    const { data } = await bucket().createSignedUrls(fehlen.map((d) => `${ORDNER}/${d}`), 3600);
    for (const e of data ?? []) if (e.signedUrl && e.path) urls.set(e.path.replace(`${ORDNER}/`, ""), { url: e.signedUrl, bis: jetzt + 55 * 60_000 });
  }
  return Object.fromEntries(dateien.filter((d) => urls.has(d)).map((d) => [d, urls.get(d)!.url]));
}

/* ---------- Fest eingebaute Sticker ---------- */
const ROT = "#d40000", DUNKEL = "#7a0006";
const Schild = ({ farbe = ROT, children }: { farbe?: string; children: React.ReactNode }) => (
  <svg viewBox="0 0 120 120" className="size-full drop-shadow-[0_2px_3px_rgba(0,0,0,.35)]" aria-hidden>
    <polygon points="16,4 116,4 116,104 104,116 4,116 4,16" fill="#fff" />
    <polygon points="19,10 110,10 110,101 101,110 10,110 10,19" fill={farbe} />
    {children}
  </svg>
);
const Wort = ({ y = 100, children, groesse = 19, farbe = "#fff" }: { y?: number; children: string; groesse?: number; farbe?: string }) => (
  <text x="60" y={y} textAnchor="middle" fontSize={groesse} fontWeight={800} fill={farbe} style={{ fontStretch: "125%", letterSpacing: "-.01em" }}
    {...(children.length * groesse * 0.82 > 90 ? { textLength: 90, lengthAdjust: "spacingAndGlyphs" } : {})}>{children}</text>
);
const Krug = ({ x, dreh }: { x: number; dreh: number }) => (
  <g transform={`rotate(${dreh} ${x + 14} 60)`}>
    <rect x={x} y="36" width="28" height="40" fill="#ffc21a" stroke="#000" strokeWidth="3" />
    <path d={`M${x - 2} 36 q4 -10 10 -4 q5 -8 11 -1 q6 -6 9 5 z`} fill="#fff" stroke="#000" strokeWidth="3" strokeLinejoin="round" />
    <path d={`M${x + 28} 44 h8 v20 h-8`} fill="none" stroke="#000" strokeWidth="4" />
    <path d={`M${x + 8} 46 v22 M${x + 18} 46 v22`} stroke="#fff" strokeOpacity=".6" strokeWidth="3" />
  </g>
);
const Becher = ({ x = 47, y = 44, s = 1 }: { x?: number; y?: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M0 0 h26 l-4 32 h-18 z" fill={ROT} stroke="#000" strokeWidth="3" strokeLinejoin="round" />
    <path d="M1 6 h24" stroke="#fff" strokeWidth="3" />
  </g>
);

export const STANDARD: { id: string; name: string; bild: React.ReactNode }[] = [
  { id: "prost", name: "Prost!", bild: <Schild><Krug x={22} dreh={-12} /><Krug x={62} dreh={12} /><path d="M58 22 l2 -8 M50 26 l-5 -6 M68 26 l5 -6" stroke="#fff" strokeWidth="3" strokeLinecap="round" /><Wort>PROST!</Wort></Schild> },
  { id: "bombe", name: "Bombe!", bild: <Schild farbe="#000"><polygon points="60,18 67,36 86,30 76,47 94,56 75,62 84,80 65,72 60,90 55,72 36,80 45,62 26,56 44,47 34,30 53,36" fill="#ffc21a" stroke={ROT} strokeWidth="3" strokeLinejoin="round" /><circle cx="60" cy="56" r="11" fill="#000" stroke="#fff" strokeWidth="2.5" /><Wort>BOMBE!</Wort></Schild> },
  { id: "nachwurf", name: "Nachwurf", bild: <Schild farbe="#000"><path d="M22 70 Q45 10 70 42" fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="5 5" /><circle cx="72" cy="44" r="6" fill="#fff" stroke="#000" strokeWidth="2" /><Becher x={62} y={52} s={0.9} /><Wort groesse={16}>NACHWURF</Wort></Schild> },
  { id: "treffer", name: "Treffer", bild: <Schild><Becher x={46} y={36} /><circle cx="59" cy="34" r="7" fill="#fff" stroke="#000" strokeWidth="2.5" /><path d="M36 30 l-8 -6 M84 30 l8 -6 M36 44 h-10 M84 44 h10" stroke="#fff" strokeWidth="3" strokeLinecap="round" /><Wort>DRIN!</Wort></Schild> },
  { id: "daneben", name: "Daneben", bild: <Schild farbe="#000"><Becher x={46} y={38} /><path d="M38 32 l44 40 M82 32 l-44 40" stroke={ROT} strokeWidth="7" strokeLinecap="square" /><Wort groesse={17}>DANEBEN</Wort></Schild> },
  { id: "flunky", name: "Flunky!", bild: <Schild><g transform="rotate(28 62 60)"><rect x="54" y="38" width="16" height="36" fill="#2f8a3b" stroke="#000" strokeWidth="3" /><rect x="58" y="26" width="8" height="13" fill="#2f8a3b" stroke="#000" strokeWidth="3" /></g><circle cx="30" cy="44" r="8" fill="#fff" stroke="#000" strokeWidth="3" /><path d="M40 44 h8 M38 36 l7 -4 M38 52 l7 4" stroke="#fff" strokeWidth="3" strokeLinecap="round" /><Wort>FLUNKY!</Wort></Schild> },
  { id: "exen", name: "Exen!", bild: <Schild farbe={DUNKEL}><g transform="rotate(-35 60 52)"><Krug x={46} dreh={0} /></g><path d="M34 74 q4 8 0 12 M42 78 q3 6 0 9" stroke="#ffc21a" strokeWidth="3" fill="none" strokeLinecap="round" /><Wort>EXEN!</Wort></Schild> },
  { id: "trichter", name: "Trichter", bild: <Schild farbe="#000"><path d="M34 22 h52 l-20 30 v26 h-12 v-26 z" fill="#fff" stroke={ROT} strokeWidth="3" strokeLinejoin="round" /><path d="M40 28 h40 l-14 20 h-12 z" fill="#ffc21a" /><Wort groesse={17}>TRICHTER</Wort></Schild> },
  { id: "nocheins", name: "Noch eins?", bild: <Schild><Krug x={42} dreh={0} /><text x="60" y="30" textAnchor="middle" fontSize="20" fontWeight={800} fill="#fff">?</text><Wort groesse={15}>NOCH EINS?</Wort></Schild> },
  { id: "legende", name: "Legende", bild: <Schild farbe="#000"><path d="M42 30 h36 v12 q0 18 -18 22 q-18 -4 -18 -22 z" fill="#ffc21a" stroke="#fff" strokeWidth="3" /><path d="M42 34 h-8 q0 12 10 14 M78 34 h8 q0 12 -10 14" fill="none" stroke="#fff" strokeWidth="3" /><path d="M54 64 h12 v8 h8 v6 h-28 v-6 h8 z" fill="#ffc21a" stroke="#fff" strokeWidth="2" /><Wort groesse={17}>LEGENDE</Wort></Schild> },
  { id: "gt", name: "GT!", bild: <Schild><path d="M30 76 L60 26 L90 76 z" fill="#000" stroke="#fff" strokeWidth="3" strokeLinejoin="round" /><path d="M60 26 v50 M52 76 l8 -14 l8 14" stroke="#fff" strokeWidth="3" fill="none" /><Wort>GT!</Wort></Schild> },
  { id: "abmarsch", name: "Ab ins Bett", bild: <Schild farbe={DUNKEL}><path d="M64 26 a22 22 0 1 0 22 30 a18 18 0 1 1 -22 -30 z" fill="#ffc21a" /><text x="82" y="36" fontSize="13" fontWeight={800} fill="#fff">z</text><text x="90" y="26" fontSize="10" fontWeight={800} fill="#fff">z</text><Wort groesse={14}>AB INS BETT</Wort></Schild> },
];

export const EMOJIS = "🍺 🍻 🥂 🍾 🍷 🥃 🧃 🎉 🥳 🔥 💥 💣 🎯 🏆 🥇 🎲 🃏 🎵 🎶 🚀 ⚡ 😂 🤣 😅 😆 😁 😎 😍 🥰 😘 😉 🤔 🙄 😬 😴 🥴 🤮 🤯 😭 😤 🫠 🫡 🤝 👍 👎 👏 🙌 💪 🙏 🤙 ✌️ 🫶 ❤️ 💔 ⭐ ✨ 👀 🙈 🏕️ ⛺ 🌲 🌧️ ❄️ ☀️ 🎆 🎇 🕛 🍖 🌭 🍕 🥨 🧀 🍟 🥓 🦆 🐐 🍀".split(" ");

/* ---------- Anzeige im Chat ---------- */
export function StickerBild({ art, id, url, klein = false }: { art: "std" | "eigen"; id: string; url?: string; klein?: boolean }) {
  const groesse = klein ? "size-full" : "size-32";
  if (art === "std") {
    const s = STANDARD.find((x) => x.id === id);
    return s ? <span role="img" aria-label={`Sticker: ${s.name}`} className={cn("block", groesse)}>{s.bild}</span> : <span className="text-muted">Sticker</span>;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt="Eigener Sticker" className={cn("block object-contain drop-shadow-[0_2px_3px_rgba(0,0,0,.35)]", groesse)} /> : <span className={cn("block animate-pulse bg-foreground/10", groesse)} aria-label="Sticker lädt" />;
}

/* ---------- Auswahl unter dem Nachrichtenfeld ---------- */
type Eigen = { datei: string; url: string };
export function StickerAuswahl({ ich, admin, emoji, sticker, zu }: { ich: string; admin: boolean; emoji: (e: string) => void; sticker: (text: string) => void; zu: () => void }) {
  const [reiter, setReiter] = useState<"emoji" | "std" | "eigen">("emoji");
  const [eigene, setEigene] = useState<Eigen[] | null>(null);
  const [editor, setEditor] = useState(false);
  const [fehler, setFehler] = useState("");

  async function laden() {
    const { data, error } = await bucket().list(ORDNER, { limit: 1000, sortBy: { column: "created_at", order: "desc" } });
    if (error) { setFehler("Eigene Sticker konnten nicht geladen werden"); setEigene([]); return; }
    const dateien = (data ?? []).filter((d) => d.id && d.name !== ".ordner").map((d) => d.name);
    const u = await stickerUrls(dateien);
    setEigene(dateien.filter((d) => u[d]).map((d) => ({ datei: d, url: u[d] })));
  }
  useEffect(() => { if (reiter !== "eigen" || eigene) return; const t = setTimeout(laden, 0); return () => clearTimeout(t); }, [reiter, eigene]);

  if (editor) return <StickerEditor ich={ich} zu={() => setEditor(false)} fertig={(datei) => { setEditor(false); setEigene(null); sticker(stickerText("eigen", datei)); }} />;

  const reiterKnopf = (k: typeof reiter, l: string) => (
    <button key={k} type="button" role="tab" aria-selected={reiter === k} onClick={() => setReiter(k)}
      className={cn("px-3 py-2 text-sm font-semibold", reiter === k ? "border-b-2 border-primary text-foreground" : "text-muted hover:text-foreground")}>{l}</button>
  );
  return (
    <div className="flex h-64 shrink-0 flex-col border-t border-border bg-card">
      <div className="flex items-center justify-between pr-1" role="tablist" aria-label="Emojis und Sticker">
        <div className="flex">{reiterKnopf("emoji", "Emojis")}{reiterKnopf("std", "Sticker")}{reiterKnopf("eigen", "Eigene")}</div>
        <button type="button" onClick={zu} aria-label="Auswahl schließen" className="grid size-8 place-items-center text-muted hover:text-foreground">
          <svg aria-hidden viewBox="0 0 24 24" className="size-4 fill-none stroke-current stroke-2"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-2" role="tabpanel">
        {reiter === "emoji" && (
          <div className="grid grid-cols-8 gap-0.5">
            {EMOJIS.map((e) => <button key={e} type="button" onClick={() => emoji(e)} aria-label={`Emoji ${e} einfügen`} className="grid aspect-square place-items-center text-2xl hover:bg-foreground/[.07]">{e}</button>)}
          </div>
        )}
        {reiter === "std" && (
          <div className="grid grid-cols-4 gap-2">
            {STANDARD.map((s) => (
              <button key={s.id} type="button" onClick={() => sticker(stickerText("std", s.id))} aria-label={`Sticker ${s.name} senden`} className="aspect-square p-0.5 transition-transform hover:scale-105">{s.bild}</button>
            ))}
          </div>
        )}
        {reiter === "eigen" && (
          <div className="grid grid-cols-4 gap-2">
            <button type="button" onClick={() => setEditor(true)} className="kante kante-s grid aspect-square place-items-center border-2 border-dashed border-border text-center text-xs font-semibold text-muted hover:border-primary hover:text-primary">
              <span><span className="block text-2xl leading-none">+</span>Neuer Sticker</span>
            </button>
            {eigene === null ? [0, 1, 2].map((i) => <span key={i} className="aspect-square animate-pulse bg-foreground/10" />)
              : eigene.map((s) => (
                <div key={s.datei} className="group relative aspect-square">
                  <button type="button" onClick={() => sticker(stickerText("eigen", s.datei))} aria-label="Eigenen Sticker senden" className="size-full p-0.5 transition-transform hover:scale-105">
                    <StickerBild art="eigen" id={s.datei} url={s.url} klein />
                  </button>
                  {(s.datei.startsWith(`${ich}-`) || admin) && (
                    <Bestaetigen titel="Sticker löschen" frage="Der Sticker verschwindet aus der Auswahl und aus allen Nachrichten." aktion="Löschen"
                      onBestaetigt={async () => { const { error } = await bucket().remove([`${ORDNER}/${s.datei}`]); if (error) setFehler("Löschen hat nicht geklappt"); else { logEintragen("Sticker", `Sticker gelöscht: ${s.datei}`); setEigene((l) => l?.filter((x) => x.datei !== s.datei) ?? l); } }}
                      ausloeser={(auf) => (
                        <button type="button" onClick={auf} aria-label="Sticker löschen" className="absolute -right-1 -top-1 grid size-6 place-items-center bg-black text-white opacity-0 focus:opacity-100 group-hover:opacity-100 max-lg:opacity-100">
                          <svg aria-hidden viewBox="0 0 24 24" className="size-3.5 fill-none stroke-current stroke-[3]"><path d="M6 6l12 12M18 6L6 18" /></svg>
                        </button>
                      )} />
                  )}
                </div>
              ))}
          </div>
        )}
        {reiter === "eigen" && eigene?.length === 0 && <p className="mt-3 text-sm text-muted">Noch keine eigenen Sticker. Mach den ersten aus einem Foto oder nur mit Text.</p>}
        {fehler && <p role="alert" className="mt-2 text-sm font-semibold text-primary">{fehler}</p>}
      </div>
    </div>
  );
}

/* ---------- Editor: Foto oder Farbe, Text oben und unten, als WebP in galerie/sticker ---------- */
const GROESSE = 512, K = 56;
const FARBEN = [["Rot", ROT], ["Schwarz", "#000"], ["Weiß", "#fff"], ["Gelb", "#ffc21a"]] as const;

function zeichnen(c: HTMLCanvasElement, bild: HTMLImageElement | null, farbe: string, zoom: number, pos: { x: number; y: number }, oben: string, unten: string) {
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, GROESSE, GROESSE);
  const ecken = (r: number) => { g.beginPath(); g.moveTo(K + r, r); g.lineTo(GROESSE - r, r); g.lineTo(GROESSE - r, GROESSE - K - r); g.lineTo(GROESSE - K - r, GROESSE - r); g.lineTo(r, GROESSE - r); g.lineTo(r, K + r); g.closePath(); };
  ecken(0); g.fillStyle = "#fff"; g.fill();
  g.save(); ecken(14); g.clip();
  if (bild) {
    const s = Math.max(GROESSE / bild.width, GROESSE / bild.height) * zoom;
    const w = bild.width * s, h = bild.height * s;
    g.drawImage(bild, (GROESSE - w) / 2 + pos.x * (w - GROESSE) / 2, (GROESSE - h) / 2 + pos.y * (h - GROESSE) / 2, w, h);
  } else { g.fillStyle = farbe; g.fillRect(0, 0, GROESSE, GROESSE); }
  g.restore();
  const hell = !bild && (farbe === "#fff" || farbe === "#ffc21a");
  const zeile = (t: string, y: number, mitte: boolean) => {
    if (!t.trim()) return;
    let px = mitte ? 120 : 76;
    const gs = g as CanvasRenderingContext2D & { fontStretch?: string };
    const satz = () => { g.font = `800 ${px}px "Archivo Variable", Archivo, sans-serif`; gs.fontStretch = "expanded"; };
    satz(); while (g.measureText(t).width > GROESSE - 70 && px > 24) { px -= 4; satz(); }
    g.textAlign = "center"; g.textBaseline = mitte ? "middle" : y < GROESSE / 2 ? "top" : "bottom";
    g.lineJoin = "round"; g.lineWidth = px / 5.5;
    g.strokeStyle = hell ? "#fff" : "#000"; g.strokeText(t, GROESSE / 2, y);
    g.fillStyle = hell ? "#000" : "#fff"; g.fillText(t, GROESSE / 2, y);
  };
  const o = oben.toUpperCase(), u = unten.toUpperCase();
  if (!bild && o && !u) zeile(o, GROESSE / 2, true);
  else { zeile(o, 40, false); zeile(u, GROESSE - 40, false); }
}

function StickerEditor({ ich, zu, fertig }: { ich: string; zu: () => void; fertig: (datei: string) => void }) {
  const leinwand = useRef<HTMLCanvasElement>(null);
  const [bild, setBild] = useState<HTMLImageElement | null>(null);
  const [farbe, setFarbe] = useState<string>(ROT);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [oben, setOben] = useState("");
  const [unten, setUnten] = useState("");
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState("");
  const zug = useRef<{ x: number; y: number; px: number; py: number } | null>(null);

  useEffect(() => {
    const c = leinwand.current; if (!c) return;
    let aus = false;
    document.fonts.load('800 40px "Archivo Variable"').catch(() => null).then(() => { if (!aus) zeichnen(c, bild, farbe, zoom, pos, oben, unten); });
    return () => { aus = true; };
  }, [bild, farbe, zoom, pos, oben, unten]);

  function datei(f: File | undefined) {
    if (!f) return;
    if (!f.type.startsWith("image/")) return setFehler("Bitte ein Bild wählen");
    const u = URL.createObjectURL(f); const i = new Image();
    i.onload = () => { setBild(i); setZoom(1); setPos({ x: 0, y: 0 }); setFehler(""); };
    i.onerror = () => setFehler("Das Bild lässt sich nicht öffnen");
    i.src = u;
  }

  async function speichern() {
    const c = leinwand.current; if (!c) return;
    if (!bild && !oben.trim() && !unten.trim()) return setFehler("Wähle ein Foto oder schreib einen Text");
    setLaeuft(true); setFehler("");
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/webp", 0.85));
    if (!blob) { setLaeuft(false); return setFehler("Sticker konnte nicht erstellt werden"); }
    const name = `${ich}-${crypto.randomUUID().slice(0, 8)}.webp`;
    const { error } = await bucket().upload(`${ORDNER}/${name}`, blob, { contentType: "image/webp" });
    setLaeuft(false);
    if (error) return setFehler("Hochladen hat nicht geklappt");
    logEintragen("Sticker", `Sticker erstellt: ${name}${[oben, unten].filter((t) => t.trim()).length ? ` („${[oben, unten].filter((t) => t.trim()).join(" / ")}“)` : ""}`);
    fertig(name);
  }

  const ziehen = (e: React.PointerEvent) => {
    if (!bild || !zug.current) return;
    const r = e.currentTarget.getBoundingClientRect();
    const k = (v: number) => Math.max(-1, Math.min(1, v));
    setPos({ x: k(zug.current.px + (2 * (e.clientX - zug.current.x)) / r.width), y: k(zug.current.py + (2 * (e.clientY - zug.current.y)) / r.height) });
  };

  return (
    <div className="absolute inset-0 z-10 flex flex-col overflow-y-auto bg-card p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="breit">Neuer Sticker</span>
        <Button size="sm" variant="outline" onClick={zu}>Abbrechen</Button>
      </div>
      <div className="grid grid-cols-[132px_minmax(0,1fr)] gap-3">
        <canvas ref={leinwand} width={GROESSE} height={GROESSE} aria-label="Vorschau des Stickers" role="img"
          className={cn("size-[132px] touch-none select-none bg-[repeating-conic-gradient(#0000000d_0_25%,transparent_0_50%)] bg-[length:16px_16px]", bild && "cursor-grab active:cursor-grabbing")}
          onPointerDown={(e) => { if (!bild) return; e.currentTarget.setPointerCapture(e.pointerId); zug.current = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y }; }}
          onPointerMove={ziehen} onPointerUp={() => { zug.current = null; }} onPointerCancel={() => { zug.current = null; }} />
        <div className="grid content-start gap-2 text-sm">
          <label className={cn("kante kante-s cursor-pointer px-3 py-2 text-center font-semibold", bild ? "bg-foreground/[.06]" : "brand text-white")}>
            {bild ? "Anderes Foto" : "Foto wählen"}
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => datei(e.target.files?.[0])} />
          </label>
          {bild ? (
            <>
              <label className="grid gap-1"><span className="text-muted">Zoom</span>
                <input type="range" min={1} max={3} step={0.05} value={zoom} onChange={(e) => setZoom(+e.target.value)} className="accent-[#d40000]" /></label>
              <button type="button" onClick={() => setBild(null)} className="justify-self-start text-muted underline underline-offset-2">Ohne Foto, nur Farbe</button>
            </>
          ) : (
            <div className="flex gap-1.5" role="radiogroup" aria-label="Hintergrund">
              {FARBEN.map(([n, f]) => (
                <button key={f} type="button" role="radio" aria-checked={farbe === f} aria-label={n} onClick={() => setFarbe(f)}
                  className={cn("size-8 border-2", farbe === f ? "border-primary outline outline-2 outline-offset-1 outline-primary" : "border-border")} style={{ background: f }} />
              ))}
            </div>
          )}
        </div>
      </div>
      {bild && <p className="mt-1 text-xs text-muted">Bild in der Vorschau verschieben.</p>}
      <div className="mt-3 grid gap-2">
        <input value={oben} onChange={(e) => setOben(e.target.value)} maxLength={24} placeholder={bild ? "Text oben" : "Text"} aria-label="Text oben"
          className="min-h-10 border-b-2 border-border bg-foreground/[.04] px-3 text-base outline-none focus:border-primary" />
        <input value={unten} onChange={(e) => setUnten(e.target.value)} maxLength={24} placeholder="Text unten" aria-label="Text unten"
          className="min-h-10 border-b-2 border-border bg-foreground/[.04] px-3 text-base outline-none focus:border-primary" />
      </div>
      {fehler && <p role="alert" className="mt-2 text-sm font-semibold text-primary">{fehler}</p>}
      <Button className="mt-3" disabled={laeuft} onClick={speichern}>{laeuft ? "Wird gespeichert …" : "Speichern und senden"}</Button>
      <p className="mt-2 text-xs text-muted">Eigene Sticker sehen und nutzen alle Mitglieder.</p>
    </div>
  );
}
