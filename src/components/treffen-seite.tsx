"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Ablauf } from "@/components/ablauf";
import { Anwesenheit } from "@/components/anwesenheit";
import { Bierwanderung } from "@/components/bierwanderung";
import { Jahreshauptversammlung } from "@/components/jahreshauptversammlung";
import { Liste, TerminBild } from "@/components/linienbilder";
import { TurnierKasten } from "@/components/turnier-kasten";
import { Zimmer } from "@/components/zimmer";
import { INHALT } from "@/lib/inhalte";
import logo from "@/lib/logo.png";
import { anwesenheitsGt, gtListe, gtTitel, spielFuer, TERMINE, treffenLink } from "@/lib/termine";

const huelle = "mx-auto max-w-6xl px-4 md:px-8";

/** Platzhalter im schwarzen Bereich für Teile, die für ein kommendes Treffen noch fehlen. */
function Leer({ titel, children }: { titel?: string; children: React.ReactNode }) {
  return (
    <div className="kante border border-dashed border-white/25 p-6">
      {titel && <h2 className="breit text-2xl">{titel}</h2>}
      <p className={titel ? "mt-2 text-white/70" : "text-white/70"}>{children}</p>
    </div>
  );
}

/**
 * Seite eines Treffens (/treffen/?gt=<jahr>-<nr>). Entsteht für jedes GT von selbst aus TERMINE bzw. der Chronik.
 * Inhalte je GT aus privat.inhalte, Schlüssel „treffen“ (Ablauf, Turnier-Text, JHV, Bierwanderung, Zimmer); gezeigt wird nur, was da ist.
 */
export function TreffenSeite() {
  const [gt, setGt] = useState<string | null>(null);
  useEffect(() => {
    const lesen = () => setGt(new URLSearchParams(location.search).get("gt") ?? anwesenheitsGt() ?? "");
    const t = setTimeout(lesen, 0);
    window.addEventListener("popstate", lesen);
    return () => { clearTimeout(t); window.removeEventListener("popstate", lesen); };
  }, []);
  // Sprungmarke (#dabei usw.) erst anfahren, wenn die Seite gezeichnet ist
  useEffect(() => {
    if (!gt || !location.hash) return;
    const t = setTimeout(() => document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView({ block: "start" }), 50);
    return () => clearTimeout(t);
  }, [gt]);
  if (gt === null) return <p className={`${huelle} py-14 text-muted`}>Lädt …</p>;

  const termin = TERMINE.find((t) => t.gt === gt);
  const alt = gtTitel(gt);
  if (!termin && !alt) {
    return (
      <div className={`${huelle} py-14`}>
        <h1 className="breit text-4xl">Treffen nicht gefunden</h1>
        <p className="mt-3 text-muted">Zu „{gt}“ gibt es kein Treffen. Alle Treffen stehen bei den Terminen und in der Chronik.</p>
        <Link href="/#termine" className="mt-5 inline-block font-semibold text-primary underline underline-offset-4">Zu den Terminen</Link>
      </div>
    );
  }

  const inhalt = INHALT.treffen[gt] ?? {};
  const name = termin?.name ?? alt!.titel.replace(/ \d{4}$/, "");
  const jahr = termin?.start.getFullYear() ?? Number(gt.slice(0, 4));
  const spiel = spielFuer(termin?.art ?? (name === "Silvester" ? "Silvester" : ""));
  const heute = new Date(); heute.setHours(0, 0, 0, 0);
  const vorbei = termin ? termin.ende < heute : true;
  const silvester = (termin?.art ?? (name === "Silvester" ? "Silvester" : "")) === "Silvester";
  // Kommende Treffen zeigen Ablauf, Bierwanderung und (nur Silvester) die Versammlung auch leer, vergangene nur, was da ist
  const zeigeAblauf = !!inhalt.ablauf?.length || !vorbei;
  const zeigeWanderung = !!inhalt.wanderung?.stopps?.length || !vorbei;
  const zeigeJhv = !!inhalt.jhv || (silvester && !vorbei);

  // Nachbar-Treffen für die Navigation unten
  const alle = [...new Set([...gtListe().map((g) => g.gt), ...TERMINE.map((t) => t.gt)])].sort();
  const i = alle.indexOf(gt);
  const davor = i > 0 ? alle[i - 1] : null, danach = i >= 0 && i < alle.length - 1 ? alle[i + 1] : null;
  const titelVon = (g: string) => { const t = TERMINE.find((x) => x.gt === g); return t ? `${t.name} ${t.start.getFullYear()}` : gtTitel(g)?.titel ?? g; };

  const sprung = [
    zeigeAblauf && ["ablauf", "Ablauf"],
    ["dabei", "Wer ist dabei"],
    ["turnier", spiel === "beerpong" ? "Beerpong" : "Flunkyball"],
    zeigeJhv && ["jhv", "Versammlung"],
    zeigeWanderung && ["wanderung", "Bierwanderung"],
  ].filter(Boolean) as [string, string][];

  return (
    <>
      <section className="relative overflow-hidden bg-black text-white" aria-labelledby="treffen-titel">
        <Image src={logo} alt="" aria-hidden className="pointer-events-none absolute -left-24 top-1/2 w-[520px] max-w-none -translate-y-1/2 opacity-[.09] [filter:brightness(0)_invert(1)]" />
        <Image src={logo} alt="" aria-hidden className="pointer-events-none absolute -left-24 top-1/2 w-[520px] max-w-none -translate-y-1/2 opacity-20" />
        <div className={`${huelle} relative py-12 md:py-16`}>
          <Link href="/#termine" className="text-sm font-semibold text-white/70 underline underline-offset-4 hover:text-white">Alle Termine</Link>
          <div className="mt-4 flex items-start justify-between gap-6">
            <div>
              <h1 id="treffen-titel" className="breit text-[clamp(40px,7vw,80px)] leading-[.95]">{name} {jahr}</h1>
              <p className="mt-4 text-lg text-white/80 tabular-nums">
                {termin?.zeitraum ?? (vorbei ? "Vergangenes Treffen" : "")}
                {(termin?.ort.name || alt?.ort) && <> · {termin?.ort.link
                  ? <a href={termin.ort.link} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-white">{termin.ort.name}</a>
                  : termin?.ort.name ?? alt?.ort}</>}
              </p>
            </div>
            <TerminBild name={name} className="h-16 w-16 shrink-0 text-white/85 md:h-24 md:w-24" />
          </div>
          <nav aria-label="Auf dieser Seite" className="mt-8 flex flex-wrap gap-2">
            {sprung.map(([id, l]) => <a key={id} href={`#${id}`} className="kante kante-s bg-white/10 px-3 py-1.5 text-sm font-semibold hover:bg-white/20">{l}</a>)}
          </nav>
        </div>
        {zeigeAblauf && (
          <div id="ablauf" className={`${huelle} relative scroll-mt-28 pb-14 lg:scroll-mt-20`}>
            <h2 className="breit mb-4 text-2xl">Ablauf</h2>
            {inhalt.ablauf?.length ? <Ablauf tage={inhalt.ablauf} /> : <Leer>Der Ablauf steht noch nicht fest. Sobald es Zeiten gibt, stehen sie hier.</Leer>}
          </div>
        )}
      </section>

      <section id="dabei" aria-labelledby="dabei-titel" className="scroll-mt-28 border-t border-border bg-foreground/[.04] lg:scroll-mt-20">
        <div className={`${huelle} py-14`}>
          <div className="mb-6 flex items-center gap-4"><Liste className="h-11 w-11 shrink-0 text-foreground/80" /><h2 id="dabei-titel" className="breit text-3xl">Wer ist dabei?</h2></div>
          <Anwesenheit eingebettet gt={gt} />
          <Zimmer z={inhalt.zimmer} />
        </div>
      </section>

      <section aria-label="Programm" className="bg-black text-white">
        <div className={`${huelle} grid gap-6 py-14`}>
          <div id="turnier" className="scroll-mt-28 lg:scroll-mt-20"><TurnierKasten gt={gt} spiel={spiel} text={inhalt.turnier} /></div>
          {zeigeJhv && (
            <div id="jhv" className="scroll-mt-28 lg:scroll-mt-20">
              {inhalt.jhv ? <Jahreshauptversammlung jhv={inhalt.jhv} /> : <Leer titel="Jahreshauptversammlung">Einladung und Tagesordnung folgen.</Leer>}
            </div>
          )}
          {zeigeWanderung && (
            <div id="wanderung" className="scroll-mt-28 lg:scroll-mt-20">
              {inhalt.wanderung?.stopps?.length ? <Bierwanderung w={inhalt.wanderung} /> : <Leer titel="Bierwanderung">Noch keine Route geplant.</Leer>}
            </div>
          )}
        </div>
      </section>

      <nav aria-label="Andere Treffen" className={`${huelle} flex flex-wrap justify-between gap-4 py-10`}>
        {davor ? <Link href={treffenLink(davor)} className="font-semibold text-primary underline underline-offset-4">{titelVon(davor)}</Link> : <span />}
        {danach && <Link href={treffenLink(danach)} className="font-semibold text-primary underline underline-offset-4">{titelVon(danach)}</Link>}
      </nav>
    </>
  );
}
