import type { Metadata } from "next";
import Link from "next/link";
import { Beerpong } from "@/components/beerpong";

export const metadata: Metadata = { title: "Beerpong – Exclusive. e.V." };

export default function Seite() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 md:px-8">
      <Link href="/" className="text-sm font-semibold text-primary underline underline-offset-4">Zur Startseite</Link>
      <h1 className="breit mb-6 mt-2 text-4xl">Beerpong · Silvester 2026</h1>
      <Beerpong />
    </div>
  );
}
