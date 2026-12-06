import Image from "next/image";
import { Beerpong } from "@/components/beerpong";
import { Bierwanderung } from "@/components/bierwanderung";
import { NaechstesGt } from "@/components/naechstes-gt";
import { OrteKarte } from "@/components/orte-karte";
import { Becherwurf } from "@/components/spiele/becherwurf";
import { Fassanstich } from "@/components/spiele/fassanstich";
import { SilvesterPlan } from "@/components/silvester-plan";
import { Sieger } from "@/components/sieger";
import { buttonVariants } from "@/components/ui/button";
import { CHRONIK } from "@/lib/chronik";
import flyer from "@/lib/flyer.webp";
import logo from "@/lib/logo.png";
import { TERMINE } from "@/lib/termine";

const STIMMEN = [
  { text: "Ich will Bier aus dem Schlauch trinken.", wer: "Jeder. Immer." },
  { text: "Hacke ist die beste Jacke.", wer: "Tobias, 24, seit 3 Jahren Mitglied" },
  { text: "Seitdem ich Mitglied bei Exclusive bin, hab ich endlich Freunde, die mich so mögen, wie ich bin.", wer: "Steffi, 25, seit einem Jahr Mitglied" },
];

const huelle = "mx-auto max-w-6xl px-4 md:px-8";
const abschnitt = `${huelle} scroll-mt-20 py-14`;

export default function Home() {
  const ersteJahr = CHRONIK.at(-1)!.jahr;
  return (
    <>
      <section className="relative overflow-hidden bg-black text-white">
        <Image src={logo} alt="" aria-hidden className="pointer-events-none absolute -right-24 top-1/2 w-[640px] max-w-none -translate-y-1/2 opacity-[.16]" />
        <div className={`${huelle} relative grid gap-10 py-14 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] md:items-end md:py-24`}>
          <div>
            <h1 className="breit text-[clamp(44px,8vw,96px)]"><span className="whitespace-nowrap">Exclusive<span className="text-[#e30009]">.</span></span><br />e.V.</h1>
            <p className="mt-6 max-w-md text-lg text-white/75">Seit {ersteJahr} unterwegs, rund 30 Leute, drei Treffen im Jahr: im Mai zum Camping, im Herbst und an Silvester.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#beerpong" className={buttonVariants()}>Zum Beerpong-Turnier</a>
              <a href="#plan" className={buttonVariants({ variant: "outline" }) + " bg-white/10 text-white hover:bg-white/20"}>Silvester-Plan</a>
            </div>
          </div>
          <NaechstesGt />
        </div>
      </section>

      <section id="termine" className={abschnitt} aria-labelledby="termine-titel">
        <h2 id="termine-titel" className="breit text-3xl">Termine</h2>
        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {TERMINE.map((t) => (
            <li key={t.zeitraum} className="kante bg-card p-5">
              <span className="block text-sm font-semibold text-primary">{t.start.getFullYear()}</span>
              <span className="breit mt-1 block text-xl">{t.name}</span>
              <span className="mt-2 block text-muted tabular-nums">{t.zeitraum}</span>
            </li>
          ))}
        </ol>
      </section>

      <section id="silvester" className="scroll-mt-16 bg-black text-white" aria-labelledby="silvester-titel">
        <div className={`${huelle} grid gap-6 py-14 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] md:items-end`}>
          <div>
            <h2 id="silvester-titel" className="breit text-[clamp(36px,6vw,64px)]">Silvester 2026</h2>
            <p className="mt-4 max-w-lg text-lg text-white/75">31.12.2026 bis 03.01.2027 im CVJM-Feriendorf Herbstein. Auslosung am Silvesterabend, Beerpong-Turnier am Neujahrstag, Bierwanderung am Samstag.</p>
          </div>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            {[["Anreise", "31.12., 11 Uhr"], ["Abreise", "03.01., 11 Uhr"], ["Unterkunft", "Familienhäuser und Tavernenhaus"], ["Jahreshauptversammlung", "01.01.2027, 16 Uhr"]].map(([a, b]) => (
              <div key={a} className="kante kante-s bg-white/10 p-3"><dt className="text-white/60">{a}</dt><dd className="font-semibold">{b}</dd></div>
            ))}
          </dl>
        </div>
      </section>
      <section id="plan" className={`${abschnitt} pb-0`} aria-label="Ablauf Silvester">
        <SilvesterPlan />
      </section>
      <section id="beerpong" className={`${abschnitt} pt-8`} aria-label="Beerpong-Turnier">
        <h2 className="breit mb-4 text-3xl">Beerpong</h2>
        <Beerpong />
      </section>

      <section id="wanderung" className={`${abschnitt} pt-0`} aria-label="Bierwanderung">
        <Bierwanderung />
      </section>

      <section id="sieger" className="scroll-mt-16 bg-foreground/[.04]" aria-labelledby="sieger-titel">
        <div className={`${huelle} py-14`}>
          <h2 id="sieger-titel" className="breit text-3xl">Ewige Sieger</h2>
          <p className="mb-8 mt-2 max-w-prose text-muted">Wer bei unseren Turnieren am Ende vorne lag. Beerpong-Sieger kommen automatisch aus beendeten Turnieren dazu.</p>
          <Sieger />
        </div>
      </section>

      <section id="spiele" className={abschnitt} aria-labelledby="spiele-titel">
        <h2 id="spiele-titel" className="breit text-3xl">Zum Aufwärmen</h2>
        <p className="mt-2 max-w-prose text-muted">Zwei Minispiele für die Wartezeit zwischen den Partien. Der Rekord bleibt nur auf deinem Gerät.</p>
        <div className="mt-8 grid gap-4 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] md:items-start">
          <div className="kante bg-card p-5">
            <h3 className="breit text-xl">Becherwurf</h3>
            <p className="mb-4 mt-1 text-sm text-muted">Erst Richtung stoppen, dann Kraft. Alle zehn Becher mit möglichst wenigen Würfen.</p>
            <Becherwurf />
          </div>
          <div className="kante bg-card p-5">
            <h3 className="breit text-xl">Fass anstechen</h3>
            <p className="mb-4 mt-1 text-sm text-muted">Im grünen Bereich zuschlagen. Jeder Treffer macht es schneller und enger.</p>
            <Fassanstich />
          </div>
        </div>
      </section>

      <section id="chronik" className={abschnitt} aria-labelledby="chronik-titel">
        <h2 id="chronik-titel" className="breit mb-8 text-3xl">Wo wir waren</h2>
        <OrteKarte />
      </section>

      <section id="ueber" className="scroll-mt-16 bg-card" aria-labelledby="ueber-titel">
        <div className={`${huelle} grid gap-10 py-14 md:grid-cols-2`}>
          <div>
            <h2 id="ueber-titel" className="breit text-3xl">Über uns</h2>
            <p className="mt-4 max-w-prose">Exclusive. ist ein eingetragener Verein mit Sitz in Köln. Laut Satzung fördern wir die gemeinsame Freizeitgestaltung von Erwachsenen, vor allem durch Campingausflüge. In der Praxis heißt das: Hütten, Zelte, Fassbier und Leute, die sich seit Jahren kennen.</p>
            <ul className="mt-8 grid gap-4">
              {STIMMEN.map((s) => (
                <li key={s.wer} className="border-l-4 border-primary pl-4">
                  <blockquote className="breit text-lg">„{s.text}“</blockquote>
                  <p className="mt-1 text-sm text-muted">{s.wer}</p>
                </li>
              ))}
            </ul>
            <p className="mt-8 max-w-prose text-muted">Die Galerie mit Fotos aller Treffen liegt im Mitgliederbereich, öffentliche Bilder gibt es auf <a className="font-semibold text-primary underline underline-offset-4" href="https://www.instagram.com/exclusivepunkt" target="_blank" rel="noopener noreferrer">Instagram</a>.</p>
          </div>
          <div id="mitglied-werden" className="scroll-mt-20 border-l-4 border-primary pl-5">
            <h3 className="breit text-2xl">Mitglied werden</h3>
            <p className="mt-3 max-w-prose">Beitrittserklärung herunterladen, ausfüllen, unterschreiben und an <a className="font-semibold text-primary underline underline-offset-4" href="mailto:exclusive.verein@gmail.com">exclusive.verein@gmail.com</a> schicken. Der Vorstand entscheidet innerhalb von vier Wochen. Der Beitrag liegt bei 5 € im Monat.</p>
            <a href={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/downloads/${encodeURIComponent("Beitrittserklaerung Exclusive eV.pdf")}`} download className={buttonVariants() + " mt-5"}>Beitrittserklärung herunterladen (PDF)</a>
            <figure className="mt-8 max-w-xs">
              <a href={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/downloads/${encodeURIComponent("Flyer Exclusive eV.pdf")}`} target="_blank" rel="noopener noreferrer">
                <Image src={flyer} alt="Unser Flyer: Werde Mitglied! Mit Zitaten von Mitgliedern, Instagram exclusivepunkt und QR-Codes" className="kante w-full" sizes="320px" />
              </a>
              <figcaption className="mt-2 text-sm text-muted">Unser Flyer zum Weitergeben. <a className="font-semibold text-primary underline underline-offset-4" href={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/downloads/${encodeURIComponent("Flyer Exclusive eV.pdf")}`} download>Als PDF zum Drucken</a></figcaption>
            </figure>
          </div>
        </div>
      </section>

      <section id="kontakt" className={abschnitt} aria-labelledby="kontakt-titel">
        <h2 id="kontakt-titel" className="breit text-3xl">Kontakt</h2>
        <p className="mt-4">Fragen, Mitgliedschaft oder Anträge zur Versammlung:</p>
        <a className="mt-2 inline-block text-lg font-semibold text-primary underline underline-offset-4" href="mailto:exclusive.verein@gmail.com">exclusive.verein@gmail.com</a>
      </section>
    </>
  );
}
