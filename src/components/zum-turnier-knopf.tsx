"use client";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { naechstesGt } from "@/lib/termine";
import { useTurniere } from "@/lib/use-turniere";

/** Führt zum Turnier des nächsten oder laufenden GTs, egal ob Beerpong oder Flunkyball. Ohne Turnier zur Übersicht. */
export function ZumTurnierKnopf() {
  const { turniere } = useTurniere();
  const echt = turniere.filter((t) => !t.name.startsWith("TEST"));
  const gt = naechstesGt();
  const t = echt.find((x) => x.gt === gt) ?? echt.find((x) => x.status !== "fertig");
  return <Link href={t ? `/turnier/?id=${t.id}` : "/turniere"} className={buttonVariants()}>Zum Turnier</Link>;
}
