"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { NeuesTurnier } from "@/components/auslosung";
import { gtTitel } from "@/lib/termine";
import { SPIELNAME } from "@/lib/turnier";
import { useTurniere } from "@/lib/use-turniere";

const STATUS: Record<string, string> = { gruppen: "Gruppenphase", ko: "K.-o.-Runde", fertig: "Beendet", anmeldung: "Wird ausgelost" };

/** Alle Turniere nach Treffen, dazu das Formular für ein neues Turnier. */
export function TurniereUebersicht() {
  const daten = useTurniere();
  const router = useRouter();
  const { geladen, turniere, teams } = daten;
  const gruppen = [...new Set(turniere.map((t) => t.gt ?? ""))].sort((a, b) => b.localeCompare(a));
  const zuSeite = (id: string) => router.push(`/turnier/?id=${id}`);

  return (
    <div className="grid gap-8">
      {!geladen ? <p className="text-muted">Lädt Turniere …</p> : !turniere.length ? <p className="text-muted">Noch kein Turnier. Lose unten das erste aus.</p> : (
        <div className="grid gap-6">
          {gruppen.map((gt) => {
            const info = gtTitel(gt);
            return (
              <section key={gt || "ohne"} aria-label={info ? info.titel : "Ohne Treffen"}>
                <h2 className="breit mb-3 text-xl">{info ? `${info.titel} · ${info.ort}` : "Ohne Treffen"}</h2>
                <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {turniere.filter((t) => (t.gt ?? "") === gt).map((t) => (
                    <li key={t.id}>
                      <Link href={`/turnier/?id=${t.id}`} className="kante flex h-full flex-col bg-card p-5 hover:bg-foreground/[.04]">
                        <span className="text-sm font-semibold text-primary">{SPIELNAME[t.spiel]}</span>
                        <span className="breit mt-1 text-lg">{t.name}</span>
                        <span className="mt-2 text-sm text-muted">{teams.filter((x) => x.turnier_id === t.id).length} Teams · {STATUS[t.status] ?? t.status}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
      <NeuesTurnier daten={daten} neu={zuSeite} />
    </div>
  );
}
