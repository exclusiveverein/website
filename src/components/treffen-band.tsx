"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { TerminBild } from "@/components/linienbilder";
import { INHALT } from "@/lib/inhalte";
import { db } from "@/lib/supabase";
import { anwesenheitsGt, spielFuer, TERMINE, treffenLink } from "@/lib/termine";

/**
 * Großer Kasten direkt unter dem Kopf der Startseite: das aktuelle Treffen (gleiche Regel wie „Wer ist dabei“),
 * mit Countdown, Zahl der Zusagen und Sprüngen auf die Treffen-Seite.
 */
export function TreffenBand() {
  const [heute, setHeute] = useState<Date | null>(null);
  const [dabei, setDabei] = useState<number | null>(null);
  const gt = anwesenheitsGt();
  const t = TERMINE.find((x) => x.gt === gt);

  useEffect(() => { const z = setTimeout(() => setHeute(new Date()), 0); return () => clearTimeout(z); }, []);
  useEffect(() => {
    if (!gt) return;
    let aus = false;
    db.rpc("anwesenheit_laden", { gt }).then(({ data }) => {
      const r = data as { ok: boolean; liste?: { tage: string[] }[] } | null;
      if (!aus && r?.ok) setDabei((r.liste ?? []).filter((p) => p.tage.length > 0).length);
    });
    return () => { aus = true; };
  }, [gt]);

  if (!t) return null;
  const tag = heute ? new Date(heute.getFullYear(), heute.getMonth(), heute.getDate()) : null;
  const bis = tag ? Math.round((t.start.getTime() - tag.getTime()) / 864e5) : null;
  const laeuft = tag ? t.start <= tag && tag <= t.ende : false;
  const vorbei = tag ? t.ende < tag : false;
  const inhalt = INHALT.treffen[t.gt] ?? {};
  const spiel = spielFuer(t.art);
  const link = treffenLink(t.gt);
  const sprung = [
    ["ablauf", "Ablauf"],
    ["dabei", "Wer ist dabei"],
    ["turnier", spiel === "beerpong" ? "Beerpong" : "Flunkyball"],
    (inhalt.jhv || t.art === "Silvester") && ["jhv", "Versammlung"],
    ["wanderung", "Bierwanderung"],
  ].filter(Boolean) as [string, string][];

  return (
    <section aria-labelledby="treffen-band-titel" className="brand text-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-[auto_minmax(0,1fr)_auto] md:items-center md:px-8">
        <div className="flex items-baseline gap-3 md:block">
          {bis !== null && bis > 0 && <>
            <span className="breit block text-[clamp(56px,9vw,96px)] leading-none tabular-nums">{bis}</span>
            <span className="font-semibold text-white/80">{bis === 1 ? "Tag" : "Tage"} noch</span>
          </>}
          {laeuft && <span className="breit block text-4xl leading-none">Jetzt</span>}
          {vorbei && <span className="breit block text-3xl leading-none">War schön</span>}
        </div>
        <div className="min-w-0 md:border-l-2 md:border-white/40 md:pl-8">
          <p className="font-semibold text-white/80">{laeuft ? "Gerade unterwegs" : vorbei ? "Letztes Treffen" : "Nächstes Treffen"}</p>
          <h2 id="treffen-band-titel" className="breit mt-1 text-[clamp(32px,5vw,56px)] leading-none">
            <Link href={link} className="hover:underline hover:decoration-4 hover:underline-offset-8">{t.name} {t.start.getFullYear()}</Link>
          </h2>
          <p className="mt-3 text-white/90 tabular-nums">
            {t.zeitraum} · {t.ort.name}
            {dabei !== null && dabei > 0 && <> · <b>{dabei} {vorbei ? "waren" : "sind"} dabei</b></>}
          </p>
          <nav aria-label={`Direkt zu ${t.name}`} className="mt-5 flex flex-wrap gap-2">
            {sprung.map(([id, l]) => <Link key={id} href={`${link}#${id}`} className="kante kante-s bg-black/25 px-3 py-1.5 text-sm font-semibold hover:bg-black/40">{l}</Link>)}
          </nav>
        </div>
        <div className="flex items-center gap-5">
          <TerminBild name={t.name} className="hidden h-20 w-20 shrink-0 text-white/90 lg:block" />
          <Link href={link} className="kante kante-s bg-white px-6 py-4 text-lg font-semibold text-black hover:bg-white/90">Zur {t.name}-Seite</Link>
        </div>
      </div>
    </section>
  );
}
