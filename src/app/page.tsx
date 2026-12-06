import Image from "next/image";
import Link from "next/link";
import { BeerpongTeaser } from "@/components/beerpong-teaser";
import { Bierwanderung } from "@/components/bierwanderung";
import { NaechstesGt } from "@/components/naechstes-gt";
import { OrteKarte } from "@/components/orte-karte";
import { SeitenNav } from "@/components/seiten-nav";
import { Fassanstich } from "@/components/spiele/fassanstich";
import { Flunkyball } from "@/components/flunkyball";
import { Merch } from "@/components/merch";
import { Regeln } from "@/components/regeln";
import { SilvesterPlan } from "@/components/silvester-plan";
import { Sieger } from "@/components/sieger";
import { buttonVariants } from "@/components/ui/button";
import { CHRONIK } from "@/lib/chronik";
import logo from "@/lib/logo.png";
import { TERMINE } from "@/lib/termine";
import { cn } from "@/lib/utils";

const huelle = "mx-auto max-w-6xl px-4 md:px-8";

function Band({ id, ton = "", titelId, label, ohneLinie, className = "", children }: { id: string; ton?: string; titelId?: string; label?: string; ohneLinie?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={titelId} aria-label={label} className={cn("scroll-mt-28 lg:scroll-mt-20", !ohneLinie && "border-t border-border", ton)}>
      <div className={cn(huelle, "py-14", className)}>{children}</div>
    </section>
  );
}

export default function Home() {
  const ersteJahr = CHRONIK.at(-1)!.jahr;
  return (
    <>
      <SeitenNav />
      <section id="start" className="relative overflow-hidden bg-black text-white">
        <Image src={logo} alt="" aria-hidden className="pointer-events-none absolute -right-32 top-1/2 w-[min(760px,140vw)] md:-right-16 max-w-none -translate-y-1/2 opacity-[.09] [filter:brightness(0)_invert(1)]" />
        <Image src={logo} alt="" aria-hidden className="pointer-events-none absolute -right-32 top-1/2 w-[min(760px,140vw)] md:-right-16 max-w-none -translate-y-1/2 opacity-30" />
        <div className={`${huelle} relative grid gap-10 py-14 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] md:items-end md:py-24`}>
          <div>
            <h1 className="breit text-[clamp(44px,8vw,96px)]"><span className="whitespace-nowrap">Exclusive<span className="text-[#e30009]">.</span></span><br />e.V.</h1>
            <p className="mt-6 max-w-md text-lg text-white/75">Seit {ersteJahr} unterwegs, rund 30 Leute, drei Treffen im Jahr: im Mai zum Camping, im Herbst und an Silvester.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/beerpong" className={buttonVariants()}>Zum Beerpong-Turnier</Link>
              <a href="#silvester" className={buttonVariants({ variant: "outline" }) + " bg-white/10 text-white hover:bg-white/20"}>Silvester-Plan</a>
            </div>
          </div>
          <NaechstesGt />
        </div>
      </section>

      <Band id="termine" titelId="termine-titel">
        <h2 id="termine-titel" className="breit text-3xl">Termine</h2>
        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {TERMINE.map((t) => (
            <li key={t.zeitraum} className="kante bg-card p-5">
              <span className="block text-sm font-semibold text-primary">{t.start.getFullYear()}</span>
              <span className="breit mt-1 block text-xl">{t.name}</span>
              <span className="mt-2 block text-muted tabular-nums">{t.zeitraum}</span>
              <a href={t.ort.link} target="_blank" rel="noopener noreferrer" className="mt-3 block text-sm font-semibold text-primary underline underline-offset-4">{t.ort.name}</a>
            </li>
          ))}
        </ol>
      </Band>

      <section id="silvester" className="relative scroll-mt-28 overflow-hidden bg-black text-white lg:scroll-mt-20" aria-labelledby="silvester-titel">
        <Image src={logo} alt="" aria-hidden className="pointer-events-none absolute -left-24 top-1/2 w-[520px] max-w-none -translate-y-1/2 opacity-[.09] [filter:brightness(0)_invert(1)]" />
        <Image src={logo} alt="" aria-hidden className="pointer-events-none absolute -left-24 top-1/2 w-[520px] max-w-none -translate-y-1/2 opacity-20" />
        <div className={`${huelle} relative py-14`}>
          <div>
            <h2 id="silvester-titel" className="breit text-[clamp(36px,6vw,64px)]">Silvester 2026</h2>
          </div>
        </div>
        <div id="plan" className={`${huelle} relative grid scroll-mt-28 gap-6 pb-14 lg:scroll-mt-20`}>
          <SilvesterPlan />
          <div id="beerpong" className="scroll-mt-28 lg:scroll-mt-20"><BeerpongTeaser /></div>
          <div id="wanderung" className="scroll-mt-28 lg:scroll-mt-20"><Bierwanderung /></div>
        </div>
      </section>


      <Band id="beerpong-regeln" ton="bg-foreground/[.04]" titelId="beerpong-regeln-titel">
        <h2 id="beerpong-regeln-titel" className="breit text-3xl">Beerpong-Regeln</h2>
        <p className="mb-8 mt-2 max-w-prose text-muted">So spielen wir an Silvester. Auslosung, Spielplan und Ergebnisse gibt es auf der <Link href="/beerpong" className="font-semibold text-primary underline underline-offset-4">Beerpong-Seite</Link>.</p>
        <Regeln />
      </Band>

      <Band id="flunkyball" titelId="flunkyball-titel">
        <h2 id="flunkyball-titel" className="breit text-3xl">Flunkyball</h2>
        <p className="mb-8 mt-2 max-w-prose text-muted">Unser Klassiker bei jedem Treffen, mal als Gruppen-, mal als Soloturnier. Die Sieger stehen <a href="#sieger" className="font-semibold text-primary underline underline-offset-4">bei den ewigen Siegern</a>.</p>
        <Flunkyball />
      </Band>

      <Band id="sieger" ton="bg-foreground/[.04]" titelId="sieger-titel">
        <h2 id="sieger-titel" className="breit text-3xl">Ewige Sieger</h2>
        <p className="mb-8 mt-2 max-w-prose text-muted">Wer bei unseren Turnieren am Ende vorne lag. Beerpong-Sieger kommen nach jedem Turnier automatisch dazu.</p>
        <Sieger />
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

      <Band id="chronik" titelId="chronik-titel">
        <h2 id="chronik-titel" className="breit mb-8 text-3xl">Wo wir waren</h2>
        <OrteKarte />
      </Band>

      <Band id="ueber" ton="bg-card" titelId="ueber-titel" className="grid gap-10 md:grid-cols-2">
          <div>
            <h2 id="ueber-titel" className="breit text-3xl">Über uns</h2>
            <p className="mt-4 max-w-prose">Exclusive. ist ein eingetragener Verein mit Sitz in Köln. Laut Satzung fördern wir die gemeinsame Freizeitgestaltung von Erwachsenen, vor allem durch Campingausflüge. In der Praxis heißt das: Hütten, Zelte, Fassbier und Leute, die sich seit Jahren kennen.</p>
            <p className="mt-4 max-w-prose text-muted">Die Galerie mit Fotos aller Treffen liegt im Mitgliederbereich, öffentliche Bilder gibt es auf <a className="font-semibold text-primary underline underline-offset-4" href="https://www.instagram.com/exclusivepunkt" target="_blank" rel="noopener noreferrer">Instagram</a>.</p>
          </div>
          <div id="mitglied-werden" className="scroll-mt-20 border-l-4 border-primary pl-5">
            <h3 className="breit text-2xl">Mitglied werden</h3>
            <p className="mt-3 max-w-prose">Beitrittserklärung herunterladen, ausfüllen, unterschreiben und an <a className="font-semibold text-primary underline underline-offset-4" href="mailto:exclusive.verein@gmail.com">exclusive.verein@gmail.com</a> schicken. Der Vorstand entscheidet innerhalb von vier Wochen. Der Beitrag liegt bei 5 € im Monat.</p>
            <a href={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/downloads/${encodeURIComponent("Beitrittserklaerung Exclusive eV.pdf")}`} download className={buttonVariants() + " mt-5 h-auto min-h-11 whitespace-normal py-2.5 text-left"}>Beitrittserklärung herunterladen (PDF)</a>
          </div>
      </Band>

      <Band id="kontakt" ton="bg-foreground/[.04]" label="Kontakt" className="grid gap-10 md:grid-cols-2 md:items-start">
        <div>
          <h2 className="breit text-3xl">Kontakt</h2>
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
