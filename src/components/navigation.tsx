"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const ANKER = [["/#termine", "Termine"], ["/#silvester", "Silvester"], ["/#beerpong", "Beerpong"], ["/#sieger", "Sieger"], ["/#chronik", "Chronik"], ["/#ueber", "Über uns"]] as const;

export function Navigation() {
  const intern = (usePathname() ?? "").startsWith("/intern");
  const klasse = "whitespace-nowrap px-2.5 py-2 text-sm font-semibold sm:px-3";
  return (
    <nav aria-label="Hauptmenü" className="flex min-w-0 items-center gap-1">
      <div className="flex min-w-0 gap-0.5 overflow-x-auto [scrollbar-width:none]">
        {ANKER.map(([href, label]) => <Link key={href} href={href} className={cn(klasse, "text-white/80 hover:text-white")}>{label}</Link>)}
      </div>
      <Link href="/intern" aria-current={intern ? "page" : undefined} className={cn(klasse, "kante kante-s shrink-0", intern ? "brand text-white" : "bg-white/10 text-white hover:bg-white/20")}>Mitglieder</Link>
    </nav>
  );
}
