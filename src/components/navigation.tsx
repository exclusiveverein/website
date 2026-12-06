"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { db } from "@/lib/supabase";
import { useKonto } from "@/lib/use-konto";
import { cn } from "@/lib/utils";

const kuerzel = (n: string) => n.split(/[\s.]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";

/** Rechts in der Kopfleiste: immer der Reiter „Mitglieder“, angemeldet zusätzlich ein Profilkreis mit Menü. */
export function Navigation() {
  const pfad = usePathname() ?? "";
  const router = useRouter();
  const { session, konto } = useKonto();
  const [offen, setOffen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!offen) return;
    const zu = (e: MouseEvent | KeyboardEvent) => { if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOffen(false); };
    document.addEventListener("mousedown", zu); document.addEventListener("keydown", zu);
    return () => { document.removeEventListener("mousedown", zu); document.removeEventListener("keydown", zu); };
  }, [offen]);

  const intern = pfad.startsWith("/intern");
  const tab = <Link href="/intern" aria-current={intern ? "page" : undefined} className={cn("kante kante-s whitespace-nowrap px-4 py-2 text-sm font-semibold", intern ? "brand text-white" : "bg-white/10 text-white hover:bg-white/20")}>Mitglieder</Link>;
  if (!session) return <nav aria-label="Hauptmenü">{tab}</nav>;

  const name = konto?.name || session.user.email?.split("@")[0] || "Mitglied";
  const admin = konto?.status === "aktiv" && konto.rolle === "admin";
  const eintrag = "block w-full px-4 py-2.5 text-left font-semibold hover:bg-foreground/[.06]";
  return (
    <nav aria-label="Hauptmenü" ref={box} className="relative flex items-center gap-2">
      {tab}
      <button type="button" aria-haspopup="menu" aria-expanded={offen} aria-label={`Menü für ${name}`} onClick={() => setOffen((o) => !o)}
        className="brand grid size-10 place-items-center rounded-full border-2 border-white/80 text-sm font-bold text-white">
        {kuerzel(name)}
      </button>
      {offen && (
        <div role="menu" className="kante absolute right-0 top-full z-40 mt-2 w-60 bg-card py-2 text-foreground shadow-lg">
          <p className="px-4 pb-2 pt-1 text-sm"><b className="block">{name}</b><span className="text-muted">{admin ? "Admin" : konto?.status === "aktiv" ? "Mitglied" : "wartet auf Freischaltung"}</span></p>
          <div className="border-t border-border pt-1">
            <Link role="menuitem" href="/intern" className={eintrag} onClick={() => setOffen(false)}>Mitgliederbereich</Link>
            {admin && <Link role="menuitem" href="/verwaltung" className={eintrag} onClick={() => setOffen(false)}>Verwaltung</Link>}
            <button role="menuitem" type="button" className={cn(eintrag, "text-primary")} onClick={async () => { setOffen(false); await db.auth.signOut(); router.push("/"); }}>Abmelden</button>
          </div>
        </div>
      )}
    </nav>
  );
}
