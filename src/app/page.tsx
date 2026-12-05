import Image from "next/image";
import Link from "next/link";
import { NaechstesGt } from "@/components/naechstes-gt";
import { buttonVariants } from "@/components/ui/button";
import logo from "@/lib/logo.png";
import { TERMINE } from "@/lib/termine";

const huelle = "mx-auto max-w-6xl px-4 md:px-8";

export default function Home() {
  return (
    <>
      <section className="relative overflow-hidden bg-black text-white">
        <Image src={logo} alt="" aria-hidden className="pointer-events-none absolute -right-24 top-1/2 w-[640px] max-w-none -translate-y-1/2 opacity-[.16]" />
        <div className={`${huelle} relative grid gap-10 py-14 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] md:items-end md:py-24`}>
          <div>
            <h1 className="breit text-[clamp(44px,8vw,96px)]"><span className="whitespace-nowrap">Exclusive<span className="text-[#e30009]">.</span></span><br />e.V.</h1>
            <p className="mt-6 max-w-md text-lg text-white/75">Rund 30 Leute, drei Treffen im Jahr: im Mai zum Camping, im Herbst und an Silvester. Dazwischen Beerpong.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/turnier" className={buttonVariants()}>Zum Beerpong-Turnier</Link>
              <Link href="/intern" className={buttonVariants({ variant: "outline" }) + " bg-white/10 text-white hover:bg-white/20"}>Mitgliederbereich</Link>
            </div>
          </div>
          <NaechstesGt />
        </div>
      </section>

      <section id="termine" className={`${huelle} py-14`} aria-labelledby="termine-titel">
        <h2 id="termine-titel" className="breit text-3xl">Termine</h2>
        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {TERMINE.map((t) => (
            <li key={t.zeitraum} className="kante relative bg-card p-5">
              <span className="block text-sm font-semibold text-primary">{t.start.getFullYear()}</span>
              <span className="breit mt-1 block text-xl">{t.name}</span>
              <span className="mt-2 block text-muted tabular-nums">{t.zeitraum}</span>
            </li>
          ))}
        </ol>
      </section>

      <section id="ueber" className="bg-card" aria-labelledby="ueber-titel">
        <div className={`${huelle} grid gap-10 py-14 md:grid-cols-2`}>
          <div>
            <h2 id="ueber-titel" className="breit text-3xl">Über uns</h2>
            <p className="mt-4 max-w-prose">Exclusive. ist ein eingetragener Verein mit Sitz in Köln. Laut Satzung fördern wir die gemeinsame Freizeitgestaltung von Erwachsenen, vor allem durch Campingausflüge. In der Praxis heißt das: Hütten, Zelte, Fassbier und Leute, die sich seit Jahren kennen.</p>
            <div id="mitglied-werden" className="mt-8 border-l-4 border-primary pl-4">
              <h3 className="breit text-xl">Mitglied werden</h3>
              <p className="mt-2 max-w-prose">Beitrittserklärung herunterladen, ausfüllen, unterschreiben und an <a className="font-semibold text-primary underline underline-offset-4" href="mailto:exclusive.verein@gmail.com">exclusive.verein@gmail.com</a> schicken. Der Vorstand entscheidet innerhalb von vier Wochen. Der Beitrag liegt bei 5 € im Monat.</p>
              <a href={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/downloads/${encodeURIComponent("Beitrittserklaerung Exclusive eV.pdf")}`} download className={buttonVariants() + " mt-4"}>Beitrittserklärung herunterladen (PDF)</a>
            </div>
          </div>
          <div className="kante brand flex flex-col justify-between gap-6 p-6 text-white">
            <div>
              <h3 className="breit text-2xl">Beerpong</h3>
              <p className="mt-2 text-white/85">Zwei Töpfe, ausgeloste Teams, Gruppenphase und Turnierbaum. Ergebnisse trägt jeder am Handy ein.</p>
            </div>
            <Link href="/turnier" className="kante kante-s self-start bg-white px-5 py-3 font-semibold text-black">Turnier öffnen</Link>
          </div>
        </div>
      </section>

      <section id="kontakt" className={`${huelle} grid gap-10 py-14 md:grid-cols-2`} aria-label="Kontakt">
        <div>
          <h2 className="breit text-3xl">Kontakt</h2>
          <p className="mt-4">Fragen, Mitgliedschaft oder Anträge zur Versammlung:</p>
          <a className="mt-2 inline-block text-lg font-semibold text-primary underline underline-offset-4" href="mailto:exclusive.verein@gmail.com">exclusive.verein@gmail.com</a>
        </div>
        <div>
          <h2 className="breit text-3xl">Fotos</h2>
          <p className="mt-4 text-muted">Die Galerie liegt im Mitgliederbereich. Öffentliche Bilder gibt es auf Instagram.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/intern" className={buttonVariants({ variant: "outline" })}>Zur Galerie</Link>
            <a href="https://www.instagram.com/exclusivepunkt" target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline" })}>@exclusivepunkt</a>
          </div>
        </div>
      </section>
    </>
  );
}
