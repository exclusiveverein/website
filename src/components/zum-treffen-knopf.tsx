"use client";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { anwesenheitsGt, TERMINE, treffenLink } from "@/lib/termine";

/** Führt zur Seite des aktuellen Treffens (gleiche Regel wie „Wer ist dabei“: bis einen Monat nach Ende, dann das nächste). */
export function ZumTreffenKnopf() {
  const gt = anwesenheitsGt();
  const t = TERMINE.find((x) => x.gt === gt);
  if (!t) return null;
  return <Link href={treffenLink(t.gt)} className={buttonVariants({ variant: "outline" }) + " border-white/60 bg-transparent text-white hover:bg-white/15"}>{t.name} {t.start.getFullYear()}</Link>;
}
