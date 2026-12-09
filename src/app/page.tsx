"use client";
import Image from "next/image";
import { BeerpongTeaser } from "@/components/beerpong-teaser";
import { Bierwanderung } from "@/components/bierwanderung";
import { NaechstesGt } from "@/components/naechstes-gt";
import { OrteKarte } from "@/components/orte-karte";
import { SeitenNav } from "@/components/seiten-nav";
import { Fassanstich } from "@/components/spiele/fassanstich";
import { Merch } from "@/components/merch";
import { ZumTurnierKnopf } from "@/components/zum-turnier-knopf";
import { SpieleRegeln } from "@/components/spiele-regeln";
import { SilvesterPlan } from "@/components/silvester-plan";
import { Jahreshauptversammlung } from "@/components/jahreshauptversammlung";
import { Sieger } from "@/components/sieger";
import { Anwesenheit } from "@/components/anwesenheit";
import { Zimmer } from "@/components/zimmer";
import { Sprueche } from "@/components/sprueche";
import { Gruppenbilder } from "@/components/gruppenbilder";
import { Galerie } from "@/components/galerie";
import { Aktuelles, Unterlagen } from "@/components/unterlagen";
import { useAnsichtAlsMitglied } from "@/lib/ansicht";
import { useKonto } from "@/lib/use-konto";
import { buttonVariants } from "@/components/ui/button";
import { CHRONIK } from "@/lib/chronik";
import logo from "@/lib/logo.png";
import { TERMINE } from "@/lib/termine";
import { cn } from "@/lib/utils";
import { Brief, Dokument, Feuerwerk, Kamera, Kartennadel, Lagerfeuer, Liste, Pokal, Sprechblase, TerminBild, Zelt } from "@/components/linienbilder";

const huelle = "mx-auto max-w-6xl px-4 md:px-8";

function Band({ id, ton = "", titelId, label, ohneLinie, className = "", children }: { id: string; ton?: string; titelId?: string; label?: string; ohneLinie?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={titelId} aria-label={label} className={cn("scroll-mt-28 lg:scroll-mt-20", !ohneLinie && "border-t border-border", ton)}>
      <div className={cn(huelle, "py-14", className)}>{children}</div>
    </section>
  );
}

export default function Home() {
  const ersteJahr = CHRONIK.at(-1)?.jahr ?? 2015;
  const { konto } = useKonto();
  const alsMitglied = useAnsichtAlsMitglied();
  const admin = konto?.rolle === "admin" && !alsMitglied;
  return (
    <>
      <SeitenNav />
      <section id="start" className="relative overflow-hidden bg-black text-white">
        <Image src={logo} alt="" aria-hidden className="pointer-events-none absolute -right-32 top-1/2 w-[min(760px,140vw)] md:-right-16 max-w-none -translate-y-1/2 opacity-[.09] [filter:brightness(0)_invert(1)]" />
        <Image src={logo} alt="" aria-hidden className="pointer-events-none absolute -right-32 top-1/2 w-[min(760px,140vw)] md:-right-16 max-w-none -translate-y-1/2 opacity-15 md:opacity-30" />
        <div className={`${huelle} relative py-14 md:py-24`}>
          <div>
            <h1 className="breit text-[clamp(44px,8vw,96px)]"><span className="whitespace-nowrap">Exclusive<span className="text-[#e30009]">.</span></span><br />e.V.</h1>
            <p className="mt-6 max-w-md text-lg text-white/75">Seit {ersteJahr} unterwegs, rund 30 Leute, drei Treffen im Jahr: im Mai zum Camping, im Herbst und an Silvester.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ZumTurnierKnopf />
            </div>
            <NaechstesGt />
          </div>
        </div>
      </section>

      <Aktuelles />

      <Band id="termine" titelId="termine-titel">
        <div className="flex items-center gap-4"><Zelt className="h-11 w-11 shrink-0 text-foreground/80" /><h2 id="termine-titel" className="breit text-3xl">Termine</h2></div>
        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {TERMINE.map((t) => (
            <li key={t.zeitraum} className="kante relative bg-card p-5">
              <TerminBild name={t.name} className="absolute right-4 top-4 h-10 w-10 text-foreground/70" />
              <span className="block text-sm font-semibold text-primary">{t.start.getFullYear()}</span>
              <span className="breit mt-1 block text-xl">{t.name}</span>
              <span className="mt-2 block text-muted tabular-nums">{t.zeitraum}</span>
              <a href={t.ort.link} target="_blank" rel="noopener noreferrer" className="mt-3 block text-sm font-semibold text-primary underline underline-offset-4">{t.ort.name}</a>
            </li>
          ))}
        </ol>
      </Band>

      <Band id="dabei" ton="bg-foreground/[.04]" titelId="dabei-titel">
        <div className="flex items-center gap-4 mb-6"><Liste className="h-11 w-11 shrink-0 text-foreground/80" /><h2 id="dabei-titel" className="breit text-3xl">Wer ist dabei?</h2></div>
        <Anwesenheit eingebettet />
        <Zimmer />
      </Band>

      <section id="silvester" className="relative scroll-mt-28 overflow-hidden bg-black text-white lg:scroll-mt-20" aria-labelledby="silvester-titel">
        <Image src={logo} alt="" aria-hidden className="pointer-events-none absolute -left-24 top-1/2 w-[520px] max-w-none -translate-y-1/2 opacity-[.09] [filter:brightness(0)_invert(1)]" />
        <Image src={logo} alt="" aria-hidden className="pointer-events-none absolute -left-24 top-1/2 w-[520px] max-w-none -translate-y-1/2 opacity-20" />
        <div className={`${huelle} relative py-14`}>
          <div>
            <div className="flex items-center justify-between gap-6"><h2 id="silvester-titel" className="breit text-[clamp(36px,6vw,64px)]">Silvester 2026</h2><Feuerwerk className="h-16 w-16 shrink-0 text-white/85 md:h-24 md:w-24" /></div>
          </div>
        </div>
        <div id="plan" className={`${huelle} relative grid scroll-mt-28 gap-6 pb-14 lg:scroll-mt-20`}>
          <SilvesterPlan />
          <div id="beerpong" className="scroll-mt-28 lg:scroll-mt-20"><BeerpongTeaser /></div>
          <div id="jhv" className="scroll-mt-28 lg:scroll-mt-20"><Jahreshauptversammlung /></div>
          <div id="wanderung" className="scroll-mt-28 lg:scroll-mt-20"><Bierwanderung /></div>
        </div>
      </section>


      <Band id="regeln" label="Spiele und Regeln">
        <SpieleRegeln />
      </Band>

      <Band id="sieger" ton="bg-foreground/[.04]" titelId="sieger-titel">
        <div className="flex items-center gap-4"><Pokal className="h-11 w-11 shrink-0 text-foreground/80" /><h2 id="sieger-titel" className="breit text-3xl">Ewige Sieger</h2></div>
        <p className="mb-8 mt-2 max-w-prose text-muted">Wer bei unseren Turnieren am Ende vorne lag. Beerpong-Sieger kommen nach jedem Turnier automatisch dazu.</p>
        <Sieger />
      </Band>


      <Band id="sprueche" titelId="sprueche-titel">
        <div className="flex items-center gap-4 mb-6"><Sprechblase className="h-11 w-11 shrink-0 text-foreground/80" /><h2 id="sprueche-titel" className="breit text-3xl">Beste Sprüche</h2></div>
        <Sprueche admin={admin} eingebettet />
      </Band>

      <Band id="chronik" ton="bg-foreground/[.04]" titelId="chronik-titel">
        <div className="flex items-center gap-4 mb-8"><Kartennadel className="h-11 w-11 shrink-0 text-foreground/80" /><h2 id="chronik-titel" className="breit text-3xl">Wo wir waren</h2></div>
        <OrteKarte />
      </Band>

      <Band id="fotos" titelId="fotos-titel">
        <div className="flex items-center gap-4 mb-6"><Kamera className="h-11 w-11 shrink-0 text-foreground/80" /><h2 id="fotos-titel" className="breit text-3xl">Fotos</h2></div>
        <Gruppenbilder admin={admin} />
        <Galerie admin={admin} />
      </Band>

      <Band id="merch" ton="bg-card" titelId="merch-titel">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="merch-titel" className="breit text-3xl">Merch</h2>
            <p className="mt-2 max-w-prose text-muted">Shirt, Pullover, Beanie, Socken und Krug mit unserem Logo. Was nachbestellbar ist, sammelt der Vorstand und bestellt gemeinsam.</p>
          </div>
          <a href="mailto:exclusive.verein@gmail.com?subject=Merch%20bestellen" className={buttonVariants()}>Nachbestellen anfragen</a>
        </div>
        <Merch />
      </Band>

      <Band id="ueber" ton="bg-foreground/[.04]" titelId="ueber-titel" className="grid gap-10 md:grid-cols-2">
          <div>
            <div className="flex items-center gap-4"><Lagerfeuer className="h-11 w-11 shrink-0 text-foreground/80" /><h2 id="ueber-titel" className="breit text-3xl">Über uns</h2></div>
            <p className="mt-4 max-w-prose">Exclusive. ist ein eingetragener Verein mit Sitz in Köln. Laut Satzung fördern wir die gemeinsame Freizeitgestaltung von Erwachsenen, vor allem durch Campingausflüge. In der Praxis heißt das: Hütten, Zelte, Fassbier und Leute, die sich seit Jahren kennen.</p>
            <p className="mt-4 max-w-prose text-muted">Fotos aller Treffen gibt es oben bei den <a className="font-semibold text-primary underline underline-offset-4" href="#fotos">Fotos</a>, öffentliche Bilder auf <a className="font-semibold text-primary underline underline-offset-4" href="https://www.instagram.com/exclusivepunkt" target="_blank" rel="noopener noreferrer">Instagram</a>.</p>
          </div>
          <div id="mitglied-werden" className="scroll-mt-20 border-l-4 border-primary pl-5">
            <h3 className="breit text-2xl">Mitglied werden</h3>
            <p className="mt-3 max-w-prose">Die Beitrittserklärung liegt unten bei den Vereinsunterlagen. Ausgefüllt und unterschrieben an <a className="font-semibold text-primary underline underline-offset-4" href="mailto:exclusive.verein@gmail.com">exclusive.verein@gmail.com</a> schicken. Der Vorstand entscheidet innerhalb von vier Wochen. Der Beitrag liegt bei 5 € im Monat.</p>
            <a href="#unterlagen" className={buttonVariants() + " mt-5"}>Zu den Vereinsunterlagen</a>
          </div>
      </Band>

      <Band id="unterlagen" titelId="unterlagen-titel">
        <div className="flex items-center gap-4 mb-6"><Dokument className="h-11 w-11 shrink-0 text-foreground/80" /><h2 id="unterlagen-titel" className="breit text-3xl">Vereinsunterlagen</h2></div>
        <Unterlagen />
      </Band>

      <Band id="kontakt" ton="bg-foreground/[.04]" label="Kontakt" className="grid gap-10 md:grid-cols-2 md:items-start">
        <div>
          <div className="flex items-center gap-4"><Brief className="h-11 w-11 shrink-0 text-foreground/80" /><h2 className="breit text-3xl">Kontakt</h2></div>
          <p className="mt-4">Fragen, Mitgliedschaft oder Anträge zur Versammlung:</p>
          <a className="mt-2 inline-block text-lg font-semibold text-primary underline underline-offset-4" href="mailto:exclusive.verein@gmail.com">exclusive.verein@gmail.com</a>
        </div>
        <div className="kante bg-card p-5">
          <h3 className="breit text-xl">Fass anstechen</h3>
          <p className="mb-4 mt-1 text-sm text-muted">Im grünen Bereich zuschlagen. Jeder Treffer macht es schneller und enger.</p>
          <Fassanstich />
        </div>
      </Band>
    </>
  );
}
