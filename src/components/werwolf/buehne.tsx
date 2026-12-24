"use client";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { ANSAGE, ROLLEN, type Oeffentlich, type Rolle } from "@/lib/werwolf";

const REIHE: Rolle[] = ["werwolf", "seher", "hexe", "jaeger", "buerger"];
const STERNE = Array.from({ length: 46 }, (_, i) => [((i * 37) % 100), ((i * 53) % 62), 1 + (i % 3), (i % 7) * 0.7] as const);
const KONFETTI = Array.from({ length: 28 }, (_, i) => [((i * 41) % 100), (i % 5) * 1.1, 5 + (i % 4) * 1.5, i % 3] as const);

/** Text, Titel und Hinweise aus dem öffentlichen Stand. */
export function buehnenText(stand: Oeffentlich | null, verbunden: boolean) {
  let titel = "Werwolf", zeile = verbunden ? "Warte auf die Spielleitung …" : "Verbinde …";
  if (!stand) return { titel, zeile };
  if (stand.phase === "aufbau") zeile = "Gleich geht es los.";
  else if (stand.phase === "verteilen") zeile = "Die Rollen werden verteilt. Niemand verrät seine Rolle.";
  else if (stand.phase === "nacht") { titel = `Nacht ${stand.runde}`; zeile = ANSAGE[stand.schritt]; }
  else if (stand.phase === "morgen") { titel = `Morgen ${stand.runde}`; zeile = stand.neueTote.length ? "Heute Nacht gestorben:" : "Heute Nacht ist niemand gestorben."; }
  else if (stand.phase === "tag") {
    titel = `Tag ${stand.runde}`;
    zeile = !stand.bmGewaehlt ? "Wählt einen Bürgermeister. Seine Stimme zählt doppelt."
      : stand.abgestimmt ? (stand.neueTote.length ? "Das Dorf hat entschieden:" : "Heute stirbt niemand.")
      : "Wer ist ein Werwolf? Diskutiert und stimmt ab.";
  } else { titel = stand.gewinner === "wolf" ? "Die Werwölfe gewinnen" : stand.gewinner === "dorf" ? "Das Dorf gewinnt" : "Niemand überlebt"; zeile = "Alle Rollen:"; }
  if (stand.offen === "jaeger") zeile = "Der Jäger nimmt jemanden mit in den Tod …";
  if (stand.offen === "nachfolger") zeile = "Der Bürgermeister bestimmt seinen Nachfolger …";
  return { titel, zeile };
}

/** Feuerwerk auf einer Leinwand: wenige Raketen, die in Rot und Weiß zerplatzen. Ruht bei reduzierter Bewegung. */
export function Feuerwerk({ an }: { an: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c || !an || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const g = c.getContext("2d")!;
    type Teil = { x: number; y: number; vx: number; vy: number; leben: number; farbe: string; rakete?: boolean; ziel?: number };
    let teile: Teil[] = [], naechste = 0, raf = 0;
    const FARBEN = ["#ffffff", "#e30009", "#ff4d4f", "#ffd9a0"];
    const groesse = () => { c.width = c.clientWidth * devicePixelRatio; c.height = c.clientHeight * devicePixelRatio; };
    groesse();
    const ro = new ResizeObserver(groesse); ro.observe(c);
    const schritt = (t: number) => {
      const w = c.width, h = c.height;
      if (t > naechste) {
        teile.push({ x: w * (0.15 + Math.random() * 0.7), y: h, vx: (Math.random() - 0.5) * w * 0.0012, vy: -h * (0.012 + Math.random() * 0.004), leben: 1, farbe: "#fff", rakete: true, ziel: h * (0.12 + Math.random() * 0.3) });
        naechste = t + 900 + Math.random() * 1600;
      }
      g.globalCompositeOperation = "destination-out"; g.fillStyle = "rgba(0,0,0,.22)"; g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = "lighter";
      const neu: Teil[] = [];
      for (const p of teile) {
        p.x += p.vx; p.y += p.vy;
        if (p.rakete) {
          p.vy *= 0.985;
          if (p.y <= (p.ziel ?? 0) || p.vy > -1) {
            const farbe = FARBEN[Math.floor(Math.random() * FARBEN.length)], n = 46, v = h * 0.006;
            for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, s = v * (0.6 + Math.random() * 0.5); neu.push({ x: p.x, y: p.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, leben: 1, farbe: Math.random() < 0.25 ? "#ffffff" : farbe }); }
            continue;
          }
        } else { p.vy += h * 0.00012; p.vx *= 0.985; p.vy *= 0.985; p.leben -= 0.012; }
        if (p.leben > 0) {
          g.globalAlpha = Math.max(0, p.leben); g.fillStyle = p.farbe;
          g.beginPath(); g.arc(p.x, p.y, (p.rakete ? 2.2 : 2.6) * devicePixelRatio, 0, Math.PI * 2); g.fill();
          neu.push(p);
        }
      }
      teile = neu; g.globalAlpha = 1;
      raf = requestAnimationFrame(schritt);
    };
    raf = requestAnimationFrame(schritt);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); g.clearRect(0, 0, c.width, c.height); };
  }, [an]);
  return <canvas ref={ref} aria-hidden className={cn("pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-1000", an ? "opacity-100" : "opacity-0")} />;
}

/** Hintergrund: Nacht schwarz, Tag tiefrot; klassisch mit Mond und Sonne, Silvester mit Feuerwerk und Konfetti. Keine hellen Flächen (Beamer). */
function Himmel({ nacht, woelfe, silvester }: { nacht: boolean; woelfe: boolean; silvester: boolean }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className={cn("absolute inset-0 transition-opacity duration-[1500ms]", nacht ? "opacity-100" : "opacity-0")} style={{ background: "radial-gradient(120% 90% at 80% 0%, #1c1c1c 0%, #000 60%)" }} />
      <div className={cn("absolute inset-0 transition-opacity duration-[1500ms]", nacht ? "opacity-0" : "opacity-100")} style={{ background: "radial-gradient(120% 100% at 85% 0%, #e30009 0%, #9a0008 45%, #4a0004 100%)" }} />
      <div className={cn("absolute inset-0 transition-opacity duration-1000", nacht ? "opacity-100" : "opacity-0")}>
        {STERNE.map(([x, y, g, d], i) => (
          <span key={i} className="absolute rounded-full bg-white" style={{ left: `${x}%`, top: `${y}%`, width: g * 2, height: g * 2, animation: `ww-funkeln ${2.5 + (i % 4)}s ${d}s ease-in-out infinite` }} />
        ))}
      </div>
      {silvester ? (
        <>
          <Feuerwerk an={nacht} />
          <span className={cn("breit absolute -bottom-[4cqw] right-[2cqw] select-none text-[24cqw] leading-none text-white/[.06] transition-opacity duration-1000")}>2027</span>
          <div className={cn("absolute inset-0 transition-opacity duration-1000", nacht ? "opacity-0" : "opacity-100")}>
            {KONFETTI.map(([x, d, dauer, art], i) => (
              <span key={i} className={cn("absolute -top-[3%] block", art === 0 ? "h-[1.6cqw] w-[.7cqw] bg-white" : art === 1 ? "h-[.9cqw] w-[.9cqw] rounded-full bg-white/80" : "h-[1.4cqw] w-[.5cqw] bg-black/60")}
                style={{ left: `${x}%`, animation: `ww-konfetti ${dauer}s ${d}s linear infinite` }} />
            ))}
          </div>
        </>
      ) : (
        <>
          <svg viewBox="0 0 200 200" className={cn("absolute right-[6cqw] top-[4cqw] h-[17cqw] w-[17cqw] transition-all duration-[1500ms]", nacht ? "translate-y-0 opacity-100" : "translate-y-[20cqw] opacity-0")}
            style={{ animation: "ww-schweben 9s ease-in-out infinite, ww-glimmen 6s ease-in-out infinite" }}>
            <path d="M128 30a74 74 0 1 0 42 128A84 84 0 0 1 128 30z" fill={woelfe ? "#e30009" : "#fff"} />
          </svg>
          <svg viewBox="0 0 200 200" className={cn("absolute right-[6cqw] top-[3cqw] h-[18cqw] w-[18cqw] transition-all duration-[1500ms]", nacht ? "translate-y-[20cqw] opacity-0" : "translate-y-0 opacity-100")}>
            <g style={{ transformOrigin: "100px 100px", animation: "ww-drehen 40s linear infinite" }} stroke="#fff" strokeWidth="9" strokeLinecap="round">
              {Array.from({ length: 12 }, (_, i) => { const a = (i * Math.PI) / 6; return <line key={i} x1={100 + Math.cos(a) * 62} y1={100 + Math.sin(a) * 62} x2={100 + Math.cos(a) * 88} y2={100 + Math.sin(a) * 88} />; })}
            </g>
            <circle cx="100" cy="100" r="46" fill="#fff" />
          </svg>
        </>
      )}
    </div>
  );
}

const Kratzer = () => (
  <svg viewBox="0 0 100 60" aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" preserveAspectRatio="none">
    {[0, 1, 2].map((i) => <path key={i} d={`M${18 + i * 22} 4 L${4 + i * 22} 56`} stroke="#e30009" strokeWidth="5" strokeLinecap="round" fill="none" strokeDasharray="120" style={{ animation: `ww-kratzer .5s ${0.15 * i}s ease-out both` }} />)}
  </svg>
);

/** Ansagen vorlesen (Web Speech, Deutsch), damit alle die Augen zu lassen können. */
function useVorlesen(text: string, an: boolean) {
  const zuletzt = useRef("");
  useEffect(() => {
    if (!an || typeof speechSynthesis === "undefined" || !text || text === zuletzt.current) return;
    zuletzt.current = text;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "de-DE"; u.rate = 0.92;
    const stimme = speechSynthesis.getVoices().find((v) => v.lang.startsWith("de"));
    if (stimme) u.voice = stimme;
    speechSynthesis.speak(u);
  }, [text, an]);
}

/** Bis Mitternacht an Silvester: „noch 2:14 bis 2027“. */
function useBisMitternacht(an: boolean) {
  const [text, setText] = useState("");
  useEffect(() => {
    if (!an) return;
    const f = () => {
      const j = new Date(), ziel = new Date(j.getFullYear() + 1, 0, 1);
      const ms = ziel.getTime() - j.getTime();
      setText(j.getMonth() === 11 && j.getDate() === 31 && ms > 0 ? `noch ${Math.floor(ms / 36e5)}:${String(Math.floor((ms % 36e5) / 6e4)).padStart(2, "0")} bis ${ziel.getFullYear()}` : "");
    };
    f(); const t = setInterval(f, 15000); return () => clearInterval(t);
  }, [an]);
  return text;
}

/**
 * Bühne mit dem öffentlichen Stand: am Beamer im Vollbild, bei der Spielleitung (Automatik) und in der persönlichen Ansicht eingebettet.
 * Größen in cqw, damit sie sich an den Rahmen anpassen.
 */
export function Buehne({ stand, raum, verbunden = true, eingebettet = false, rechts, children, vollbildZiel }: {
  stand: Oeffentlich | null; raum: string; verbunden?: boolean; eingebettet?: boolean;
  rechts?: React.ReactNode; children?: React.ReactNode; vollbildZiel?: React.RefObject<HTMLElement | null>;
}) {
  const [vorlesen, setVorlesen] = useState(false);
  useEffect(() => { const t = setTimeout(() => { try { setVorlesen(localStorage.getItem("werwolf-vorlesen") === "1"); } catch { /* egal */ } }, 0); return () => clearTimeout(t); }, []);
  const flaeche = useRef<HTMLDivElement>(null);
  const silvester = stand?.thema === "silvester";
  const ende = stand?.phase === "ende";
  const nacht = !stand || ["aufbau", "verteilen", "nacht"].includes(stand.phase) || (ende && stand.gewinner === "wolf");
  const { titel: t0, zeile } = buehnenText(stand, verbunden);
  const titel = silvester && t0 === "Werwolf" ? "Silvester-Werwolf" : t0;
  const tote = stand && stand.phase !== "nacht" && !ende ? stand.neueTote : [];
  useVorlesen([zeile, tote.length ? tote.map((x) => x.name).join(", ") : ""].filter(Boolean).join(" "), vorlesen);
  const mitternacht = useBisMitternacht(silvester);
  const nw = stand?.nachtwahl;
  const hoechste = Math.max(1, ...(stand?.stimmen.map((x) => x.anzahl) ?? [1]));
  const zeigeStimmen = !!stand?.abstimmung && ["tag", "bm"].includes(stand.abstimmung) && stand.stimmen.length > 0;
  const schluessel = `${stand?.phase}-${stand?.runde}-${stand?.schritt}-${stand?.offen}-${stand?.abgestimmt}`;
  const offenAm = !stand || stand.phase === "aufbau" || stand.phase === "verteilen";
  const knopf = "underline underline-offset-4 decoration-2";

  return (
    <div ref={flaeche} className={cn("@container relative flex flex-col overflow-hidden bg-black text-white", eingebettet ? "kante min-h-[min(78vh,62cqw)] w-full" : "fixed inset-0 z-[70]")}>
      <Himmel nacht={nacht} woelfe={!!ende && stand?.gewinner === "wolf"} silvester={silvester} />

      <div className="relative flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-[4cqw] pt-[2.5cqw] text-[max(13px,1.3cqw)] font-semibold">
        <span>{offenAm ? <>Mitspielen: Werwolf → Mitspielen → Raum <span className="breit text-[1.35em]">{raum}</span></> : `Raum ${raum}`}{mitternacht && <span className="ml-3 rounded-sm bg-white/15 px-2 py-0.5 tabular-nums">{mitternacht}</span>}</span>
        <span className="flex flex-wrap items-center gap-4">
          {!verbunden && <span>verbindet …</span>}
          {stand?.antiCheat && <span title="Anti-Schummeln an: keine geheimen Infos auf der Bühne">🔒 Anti-Schummeln</span>}
          <button type="button" aria-pressed={vorlesen} className={knopf} onClick={() => { const n = !vorlesen; setVorlesen(n); try { localStorage.setItem("werwolf-vorlesen", n ? "1" : "0"); } catch { /* egal */ } if (!n) speechSynthesis?.cancel(); }}>
            {vorlesen ? "🔊 Ansagen an" : "🔈 Ansagen aus"}
          </button>
          <button type="button" className={knopf} onClick={() => { const z = vollbildZiel?.current ?? flaeche.current; if (document.fullscreenElement) void document.exitFullscreen(); else void z?.requestFullscreen(); }}>Vollbild</button>
          {rechts}
        </span>
      </div>

      <div key={schluessel} className="relative max-w-[70cqw] px-[4cqw] pt-[3.5cqw]" style={{ animation: "ww-auf .9s ease-out both" }}>
        {silvester && offenAm && <p className="mb-[1cqw] text-[max(14px,1.6cqw)] font-semibold tracking-wide text-white/90">Exclusive. Silvester-Spezial</p>}
        <h1 className="breit text-[clamp(30px,7.5cqw,160px)] leading-[.92] [text-shadow:0_.4cqw_2cqw_rgba(0,0,0,.45)]" style={ende ? { animation: "ww-heulen 2.4s ease-in-out infinite" } : undefined}>{titel}</h1>
        <p className="mt-[1.6cqw] text-[clamp(17px,2.6cqw,56px)] font-semibold leading-tight">{zeile}</p>
      </div>

      {nw && (
        <div className="relative mt-[2.5cqw] flex flex-wrap gap-[2cqw] px-[4cqw]">
          {nw.art === "wolf" && (
            <div className="relative bg-black/60 px-[2.5cqw] py-[1.6cqw] ring-4 ring-[#e30009]" style={{ animation: "ww-auf .5s ease-out both" }}>
              <span className="block text-[clamp(13px,1.5cqw,32px)] font-semibold">Gewählt</span>
              <span className="breit relative block text-[clamp(26px,4.2cqw,96px)] leading-none">{nw.opfer ?? "noch niemand"}{nw.opfer && <Kratzer key={nw.opfer} />}</span>
            </div>
          )}
          {nw.art === "hexe" && (
            <>
              <div className="bg-black/60 px-[2.5cqw] py-[1.6cqw] ring-4 ring-white" style={nw.gerettet ? { animation: "ww-rettung 1.4s ease-out infinite" } : undefined}>
                <span className="block text-[clamp(13px,1.5cqw,32px)] font-semibold">Opfer der Werwölfe</span>
                <span className="breit block text-[clamp(24px,3.8cqw,84px)] leading-none">{nw.opfer ?? "niemand"}</span>
                <span className="mt-[.6cqw] block text-[clamp(14px,1.7cqw,38px)] font-semibold">{nw.gerettet ? "✚ wird gerettet" : "wird nicht gerettet"}</span>
              </div>
              <div className="relative overflow-hidden bg-black/60 px-[2.5cqw] py-[1.6cqw] ring-4 ring-[#e30009]">
                <span className="block text-[clamp(13px,1.5cqw,32px)] font-semibold">Gifttrank</span>
                <span className="breit block text-[clamp(24px,3.8cqw,84px)] leading-none">{nw.gift ?? "nicht benutzt"}</span>
                {nw.gift && [0, 1, 2].map((i) => <span key={i} aria-hidden className="absolute top-0 h-[1.2cqw] w-[.6cqw] rounded-b-full bg-[#e30009]" style={{ left: `${25 + i * 25}%`, animation: `ww-tropfen 1.6s ${i * 0.4}s ease-in infinite` }} />)}
              </div>
            </>
          )}
        </div>
      )}

      {tote.length > 0 && (
        <ul className="relative mt-[2.5cqw] flex flex-wrap gap-[2cqw] px-[4cqw]">
          {tote.map((t, i) => (
            <li key={t.name} className="relative overflow-hidden bg-black px-[3cqw] py-[1.6cqw] ring-4 ring-white" style={{ animation: `ww-tod 1.1s ${0.5 + i * 0.5}s ease-out both` }}>
              <span aria-hidden className="absolute inset-0 bg-[#e30009]" style={{ animation: `ww-blitz .9s ${0.5 + i * 0.5}s ease-out both` }} />
              <span className="breit relative block text-[clamp(28px,4.8cqw,110px)] leading-none">{t.name}</span>
              {t.rolle && <span className="relative mt-[.6cqw] block text-[clamp(15px,1.9cqw,42px)] font-semibold text-[#ff4d4f]">{ROLLEN[t.rolle].name}</span>}
            </li>
          ))}
        </ul>
      )}

      {zeigeStimmen && (
        <ol aria-label="Stimmen" className="relative mt-[2cqw] grid max-w-[72cqw] gap-[.7cqw] px-[4cqw]">
          {stand!.stimmen.slice(0, 6).map((v) => (
            <li key={v.name} className="grid grid-cols-[minmax(0,16cqw)_1fr_auto] items-center gap-[1.5cqw] text-[clamp(14px,1.8cqw,38px)] font-semibold">
              <span className="truncate">{v.name}</span>
              <span className="h-[1.6cqw] min-h-2 bg-black/40"><span className="block h-full bg-white transition-[width] duration-700" style={{ width: `${(v.anzahl / hoechste) * 100}%` }} /></span>
              <span className="breit tabular-nums">{v.anzahl}</span>
            </li>
          ))}
        </ol>
      )}

      {children && <div className="relative px-[4cqw] pt-[2.5cqw]">{children}</div>}

      {stand && stand.spieler.length > 0 && (
        <ul className="relative mt-auto grid grid-cols-[repeat(auto-fill,minmax(max(118px,12.5cqw),1fr))] gap-[.9cqw] px-[4cqw] pb-[1.5cqw] pt-[2.5cqw]">
          {stand.spieler.map((p) => (
            <li key={p.id} className={cn("kante kante-s px-[1.1cqw] py-[.8cqw] transition-colors duration-700", ende && p.rolle === "werwolf" ? "bg-[#e30009]" : p.lebt ? "bg-white/15" : "bg-black/70")}>
              <span className={cn("block truncate text-[clamp(14px,1.6cqw,36px)] font-semibold", !p.lebt && !ende && "line-through decoration-[#e30009] decoration-4")}>{p.bm && <span aria-label="Bürgermeister">★ </span>}{p.name}</span>
              <span className="block text-[clamp(11px,1.1cqw,24px)] font-semibold">{p.rolle ? ROLLEN[p.rolle].name : p.lebt ? "lebt" : "tot"}</span>
            </li>
          ))}
        </ul>
      )}
      {stand && Object.keys(stand.anzahl).length > 0 && !ende && (
        <p className="relative px-[4cqw] pb-[2.5cqw] text-[clamp(12px,1.15cqw,24px)] font-semibold">
          Im Spiel: {REIHE.filter((r) => stand.anzahl[r]).map((r) => `${stand.anzahl[r]} ${stand.anzahl[r] === 1 ? ROLLEN[r].name : ROLLEN[r].mehrzahl}`).join(", ")}
        </p>
      )}
    </div>
  );
}
