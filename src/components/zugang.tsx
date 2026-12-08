"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { useKonto } from "@/lib/use-konto";

const OFFEN = ["/intern", "/datenschutz", "/impressum"];

/** Die ganze Seite ist nur für freigeschaltete Mitglieder. Frei bleiben nur Anmeldung und Datenschutz. */
export function Zugang({ children }: { children: React.ReactNode }) {
  const pfad = usePathname();
  const { session, konto, bereit, aktiv } = useKonto();
  if (OFFEN.some((p) => pfad.startsWith(p))) return <>{children}</>;
  if (!bereit || (session && !konto)) return <p className="py-24 text-center text-muted">Lädt …</p>;
  if (aktiv) return <>{children}</>;
  return (
    <div className="mx-auto grid max-w-md gap-4 px-4 py-20 text-center">
      <h1 className="breit text-3xl">Nur für Mitglieder</h1>
      <p className="text-muted">
        {session && konto?.status === "wartend" ? "Dein Konto wartet noch auf Freischaltung durch den Vorstand."
          : session && konto?.status === "gesperrt" ? "Dein Konto ist gesperrt. Melde dich beim Vorstand."
          : "Melde dich mit deinem Mitgliedskonto an, um die Seite zu sehen."}
      </p>
      <Link href="/intern" className={`${buttonVariants()} justify-self-center`}>{session ? "Zum Mitgliederbereich" : "Anmelden"}</Link>
    </div>
  );
}
