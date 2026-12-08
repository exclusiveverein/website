"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { setzeAnsichtAlsMitglied, useAnsichtAlsMitglied } from "@/lib/ansicht";
import { db } from "@/lib/supabase";
import { useKonto } from "@/lib/use-konto";
import { cn } from "@/lib/utils";

const kuerzel = (n: string) => n.split(/[\s.]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";

/** Rechts in der Kopfleiste: abgemeldet der Reiter „Anmelden“, angemeldet der Profilkreis mit Menü (Mein Konto, Verwaltung, Abmelden). */
export function Navigation() {
  const pfad = usePathname() ?? "";
  const router = useRouter();
  const { session, konto } = useKonto();
  const [offen, setOffen] = useState(false);
  const alsMitglied = useAnsichtAlsMitglied();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!offen) return;
    const zu = (e: MouseEvent | KeyboardEvent) => { if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOffen(false); };
    document.addEventListener("mousedown", zu); document.addEventListener("keydown", zu);
    return () => { document.removeEventListener("mousedown", zu); document.removeEventListener("keydown", zu); };
  }, [offen]);

  // Wartende Konten für den Vorstand: beim Seitenwechsel und alle zwei Minuten neu
  const istVorstand = konto?.status === "aktiv" && konto?.rolle === "admin";
  const [wartend, setWartend] = useState(0);
  useEffect(() => {
    if (!istVorstand) return;
    let aus = false;
    const holen = async () => { const { data } = await db.rpc("wartende_anzahl"); if (!aus) setWartend(Number(data) || 0); };
    const t = setTimeout(holen, 0);
    const i = setInterval(holen, 120000);
    return () => { aus = true; clearTimeout(t); clearInterval(i); };
  }, [istVorstand, pfad]);

  const intern = pfad.startsWith("/intern");
  const tab = <Link href="/intern" aria-current={intern ? "page" : undefined} className={cn("kante kante-s whitespace-nowrap px-4 py-2 text-sm font-semibold", intern ? "brand text-white" : "bg-white/10 text-white hover:bg-white/20")}>Anmelden</Link>;
  if (!session) return <nav aria-label="Hauptmenü">{tab}</nav>;

  const name = konto?.name || session.user.email?.split("@")[0] || "Mitglied";
  const echtAdmin = konto?.status === "aktiv" && konto.rolle === "admin";
  const admin = echtAdmin && !alsMitglied;
  const eintrag = "block w-full px-4 py-2.5 text-left font-semibold hover:bg-foreground/[.06]";
  return (
    <nav aria-label="Hauptmenü" ref={box} className="relative flex items-center gap-2">
      <span className="relative">
        <button type="button" aria-haspopup="menu" aria-expanded={offen} aria-label={`Menü für ${name}${admin && wartend ? `, ${wartend} ${wartend === 1 ? "Konto wartet" : "Konten warten"} auf Freischaltung` : ""}`} onClick={() => setOffen((o) => !o)}
          className={cn("kante kante-s grid size-10 place-items-center text-sm font-bold", alsMitglied ? "bg-white text-black" : "brand text-white")}>
          {kuerzel(name)}
        </button>
        {admin && wartend > 0 && <span aria-hidden className="pointer-events-none absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center bg-white px-1 text-[11px] font-bold text-black tabular-nums shadow">{wartend}</span>}
      </span>
      {offen && (
        <div role="menu" className="kante absolute right-0 top-full z-40 mt-2 w-60 bg-card py-2 text-foreground shadow-lg">
          <p className="px-4 pb-2 pt-1 text-sm"><b className="block">{name}</b><span className="text-muted">{konto?.status !== "aktiv" ? "wartet auf Freischaltung" : konto.titel || (admin ? "Vorstand" : "Mitglied")}{alsMitglied && " · Ansicht als Mitglied"}</span></p>
          <div className="border-t border-border pt-1">
            <Link role="menuitem" href="/intern" className={eintrag} onClick={() => setOffen(false)}>Mein Konto</Link>
            {admin && (
              <Link role="menuitem" href="/verwaltung" className={cn(eintrag, "flex items-center justify-between gap-3")} onClick={() => setOffen(false)}>
                Verwaltung
                {wartend > 0 && <span className="brand px-2 py-0.5 text-xs text-white">{wartend} {wartend === 1 ? "wartet" : "warten"}</span>}
              </Link>
            )}
            {admin && <Link role="menuitem" href="/log" className={eintrag} onClick={() => setOffen(false)}>Log</Link>}
            {echtAdmin && (
              <button role="menuitemcheckbox" aria-checked={alsMitglied} type="button" className={cn(eintrag, "flex items-center justify-between gap-3")}
                onClick={() => { setOffen(false); setzeAnsichtAlsMitglied(!alsMitglied); if (!alsMitglied && pfad.startsWith("/verwaltung")) router.push("/intern"); }}>
                <span>Ansicht als Mitglied<small className="block font-normal text-muted">So sehen normale Mitglieder die Seite</small></span>
                <span aria-hidden className={cn("relative h-5 w-9 shrink-0 rounded-full transition-colors", alsMitglied ? "bg-primary" : "bg-foreground/20")}>
                  <span className={cn("absolute top-0.5 size-4 rounded-full bg-white transition-all", alsMitglied ? "left-[18px]" : "left-0.5")} />
                </span>
              </button>
            )}
            <button role="menuitem" type="button" className={cn(eintrag, "text-primary")} onClick={async () => { setOffen(false); await db.auth.signOut(); router.push("/"); }}>Abmelden</button>
          </div>
        </div>
      )}
    </nav>
  );
}
