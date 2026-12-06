import Link from "next/link";
import { Becherwurf } from "@/components/spiele/becherwurf";
import { buttonVariants } from "@/components/ui/button";

export default function NichtGefunden() {
  return (
    <div className="mx-auto grid max-w-5xl gap-10 px-4 py-14 md:grid-cols-2 md:items-center md:px-8">
      <div>
        <p className="breit text-7xl text-primary">404</p>
        <h1 className="breit mt-2 text-3xl">Daneben.</h1>
        <p className="mt-3 text-muted">Diese Seite gibt es nicht. Aber wo du schon mal hier bist: ein Wurf geht noch.</p>
        <Link href="/" className={buttonVariants() + " mt-6"}>Zur Startseite</Link>
      </div>
      <div className="kante bg-card p-5"><Becherwurf /></div>
    </div>
  );
}
