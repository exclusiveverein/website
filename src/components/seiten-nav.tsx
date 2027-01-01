"use client";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** In Seitenreihenfolge, in Gruppen: Treffen, Spiele, Erinnerungen, Verein. Zwischen den Gruppen steht ein Trenner. */
const GRUPPEN = [
  [["termine", "Termine"]],
  [["regeln", "Spiele"], ["sieger", "Sieger"], ["sprueche", "Sprüche"]],
  [["chronik", "Chronik"], ["fotos", "Fotos"]],
  [["ueber", "Über uns"], ["unterlagen", "Unterlagen"], ["kontakt", "Kontakt"]],
] as const;
const ABSCHNITTE = GRUPPEN.flat();
const gruppeStart = new Set<string>(GRUPPEN.slice(1).map((g) => g[0][0]));

/** Orientierung auf dem One-Pager: Handy und Tablet als Leiste unter der Kopfzeile, Desktop als Punkte am rechten Rand. */
export function SeitenNav() {
  const [aktiv, setAktiv] = useState<string>("");
  const leiste = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let raf = 0;
    const pruefen = () => {
      raf = 0;
      const linie = window.innerHeight * 0.35;
      let aktuell = "";
      for (const [id] of ABSCHNITTE) { const el = document.getElementById(id); if (el && el.getBoundingClientRect().top <= linie) aktuell = id; }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) aktuell = ABSCHNITTE.at(-1)![0];
      setAktiv(aktuell);
    };
    const anstossen = () => { if (!raf) raf = requestAnimationFrame(pruefen); };
    pruefen();
    window.addEventListener("scroll", anstossen, { passive: true });
    window.addEventListener("resize", anstossen);
    return () => { window.removeEventListener("scroll", anstossen); window.removeEventListener("resize", anstossen); cancelAnimationFrame(raf); };
  }, []);

  useEffect(() => {
    const el = leiste.current?.querySelector<HTMLElement>(`[data-id="${aktiv}"]`);
    const l = leiste.current;
    if (el && l) l.scrollTo({ left: el.offsetLeft - (l.clientWidth - el.offsetWidth) / 2, behavior: "smooth" });
  }, [aktiv]);

  return (
    <>
      <nav aria-label="Abschnitte" className="sticky top-[63px] z-20 border-b border-border bg-background/95 backdrop-blur lg:hidden print:hidden">
        <div ref={leiste} className="flex items-center gap-1 overflow-x-auto px-3 py-2 [scrollbar-width:none] [mask-image:linear-gradient(to_right,transparent,black_12px,black_calc(100%-28px),transparent)]">
          {ABSCHNITTE.map(([id, label]) => (
            <span key={id} className="flex shrink-0 items-center gap-1">
              {gruppeStart.has(id) && <span aria-hidden className="mx-1 h-4 w-px bg-border" />}
              <a data-id={id} href={`#${id}`} aria-current={aktiv === id ? "location" : undefined}
                className={cn("kante kante-s whitespace-nowrap px-3 py-1.5 text-sm font-semibold", aktiv === id ? "brand text-white" : "text-foreground/70 hover:text-foreground")}>
                {label}
              </a>
            </span>
          ))}
        </div>
      </nav>
      <nav aria-label="Abschnitte" className="fixed right-4 top-1/2 z-20 hidden -translate-y-1/2 lg:block print:hidden">
        <ul className="grid gap-2">
          {ABSCHNITTE.map(([id, label]) => (
            <li key={id} className={cn(gruppeStart.has(id) && "mt-3")}>
              <a href={`#${id}`} aria-current={aktiv === id ? "location" : undefined} className="group flex items-center justify-end gap-2">
                <span className={cn("kante kante-s bg-black px-2 py-0.5 text-xs font-semibold text-white transition-opacity", aktiv === id ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100")}>{label}</span>
                <span className={cn("block h-3 w-3 rotate-45 border-2 transition-colors", aktiv === id ? "border-primary bg-primary" : "border-muted bg-background")} />
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
