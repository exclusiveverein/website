"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/** Rechts in der Kopfleiste nur der Mitgliederbereich; zur Startseite geht es über das Logo. */
export function Navigation() {
  const intern = (usePathname() ?? "").startsWith("/intern");
  return (
    <nav aria-label="Hauptmenü">
      <Link href="/intern" aria-current={intern ? "page" : undefined} className={cn("kante kante-s whitespace-nowrap px-4 py-2 text-sm font-semibold", intern ? "brand text-white" : "bg-white/10 text-white hover:bg-white/20")}>Mitglieder</Link>
    </nav>
  );
}
