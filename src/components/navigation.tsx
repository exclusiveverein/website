"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS = [["/", "Start"], ["/turnier", "Bier-Pong"], ["/intern", "Mitglieder"]] as const;

export function Navigation() {
  const pfad = usePathname().replace(/\/$/, "") || "/";
  return (
    <nav aria-label="Hauptmenü" className="flex gap-1 overflow-x-auto">
      {LINKS.map(([href, label]) => {
        const aktiv = href === "/" ? pfad === "/" : pfad.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={aktiv ? "page" : undefined}
            className={cn("kante kante-s whitespace-nowrap px-3 py-2 text-sm font-semibold sm:px-4", aktiv ? "brand text-white" : "text-white/80 hover:bg-white/10 hover:text-white")}>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
