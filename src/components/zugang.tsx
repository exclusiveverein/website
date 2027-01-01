"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { inhalteGeladen, inhalteLaden } from "@/lib/inhalte";
import { useKonto } from "@/lib/use-konto";
import { db } from "@/lib/supabase";

const OFFEN = ["/intern", "/datenschutz", "/impressum"];
/** Alle Seiten der App. Was hier nicht steht, ist die Fehlerseite (404) und für alle sichtbar. Neue Seiten hier eintragen. */
const SEITEN = ["/beerpong", "/decknamen", "/fassdieb", "/gildenland", "/glueckskiste", "/kneipentour", "/log", "/montagsmaler", "/spielhalle", "/stadt-land-fluss", "/treffen", "/turnier", "/turniere", "/verwaltung", "/wer-bin-ich", "/werwolf"];

/** Die ganze Seite ist nur für freigeschaltete Mitglieder. Frei bleiben nur Anmeldung und Datenschutz.
 *  Für Mitglieder werden vorher die Inhalte (Termine, Chronik, Pläne, Regeln) aus der Datenbank geladen. */
export function Zugang({ children }: { children: React.ReactNode }) {
  const pfad = usePathname();
  const { session, konto, bereit, aktiv } = useKonto();
  const [inhalt, setInhalt] = useState<"offen" | "laedt" | "da" | "fehler">(inhalteGeladen() ? "da" : "offen");

  useEffect(() => {
    if (!aktiv || inhalt !== "offen") return;
    const t = setTimeout(async () => { setInhalt("laedt"); setInhalt((await inhalteLaden()) ? "da" : "fehler"); }, 0);
    return () => clearTimeout(t);
  }, [aktiv, inhalt]);

  // Tagesbonus für die Glückskiste beim ersten Besuch am Tag (je Browser einmal nachfragen, die Datenbank zählt sowieso nur einmal)
  useEffect(() => {
    if (!aktiv) return;
    const heute = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
    try { if (localStorage.getItem("glueck-bonus") === heute) return; } catch { /* egal */ }
    const t = setTimeout(() => { void db.rpc("glueck_bonus", { art: "login" }).then(({ error }) => { if (!error) try { localStorage.setItem("glueck-bonus", heute); } catch { /* egal */ } }); }, 1500);
    return () => clearTimeout(t);
  }, [aktiv]);

  const unbekannt = pfad !== "/" && ![...OFFEN, ...SEITEN].some((p) => pfad === p || pfad.startsWith(`${p}/`));
  const offen = unbekannt || OFFEN.some((p) => pfad.startsWith(p));
  if (aktiv && inhalt === "fehler") return (
    <div className="mx-auto grid max-w-md gap-4 px-4 py-20 text-center">
      <h1 className="breit text-3xl">Inhalte nicht geladen</h1>
      <p className="text-muted">Die Verbindung zur Datenbank hat nicht geklappt.</p>
      <button type="button" className={`${buttonVariants()} justify-self-center`} onClick={() => setInhalt("offen")}>Nochmal versuchen</button>
    </div>
  );
  if (aktiv && inhalt !== "da") return <p className="py-24 text-center text-muted">Lädt …</p>;
  if (offen || aktiv) return <>{children}</>;
  if (!bereit || (session && !konto)) return <p className="py-24 text-center text-muted">Lädt …</p>;
  return (
    <div className="mx-auto grid max-w-md gap-4 px-4 py-20 text-center">
      <h1 className="breit text-3xl">Nur für Mitglieder</h1>
      <p className="text-muted">
        {session && konto?.status === "wartend" ? "Dein Konto wartet noch auf Freischaltung durch den Vorstand."
          : session && konto?.status === "gesperrt" ? "Dein Konto ist gesperrt. Melde dich beim Vorstand."
          : "Melde dich mit deinem Mitgliedskonto an, um die Seite zu sehen."}
      </p>
      <Link href="/intern" className={`${buttonVariants()} justify-self-center`}>{session ? "Mein Konto" : "Anmelden"}</Link>
    </div>
  );
}
