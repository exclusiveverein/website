"use client";
import { useCallback, useEffect, useId, useState } from "react";
import { Card } from "@/components/ui/card";
import { db } from "@/lib/supabase";
import type { Tables } from "@/lib/database.types";

const zeit = (z: string) => new Date(z).toLocaleString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** Was wann im Turnier passiert ist. Wird von der Datenbank bei jeder Aenderung geschrieben. */
export function Verlauf({ turnierId }: { turnierId: string }) {
  const [eintraege, setEintraege] = useState<Tables<"verlauf">[] | null>(null);
  const [alle, setAlle] = useState(false);
  const id = useId();
  const laden = useCallback(async () => {
    const { data } = await db.from("verlauf").select("*").eq("turnier_id", turnierId).order("zeit", { ascending: false }).limit(500);
    setEintraege(data ?? []);
  }, [turnierId]);
  useEffect(() => {
    const t = setTimeout(laden, 0);
    const kanal = db.channel(`verlauf${id}`).on("postgres_changes", { event: "INSERT", schema: "public", table: "verlauf" }, laden).subscribe();
    return () => { clearTimeout(t); db.removeChannel(kanal); };
  }, [laden, id]);

  const liste = alle ? eintraege ?? [] : (eintraege ?? []).slice(0, 8);
  return (
    <Card title="Verlauf">
      <p className="mb-3 text-sm text-muted">Jede Auslosung, jedes Ergebnis, jede Korrektur und jede Namensänderung mit Uhrzeit.</p>
      {eintraege === null ? <p className="text-muted">Lädt …</p> : !eintraege.length ? <p className="text-muted">Noch keine Einträge.</p> : (
        <ol>
          {liste.map((e) => (
            <li key={e.id} className="grid grid-cols-[8.5rem_1fr] gap-3 border-t border-border py-2 text-sm">
              <time dateTime={e.zeit} className="tabular-nums text-muted">{zeit(e.zeit)}</time>
              <span className={e.text.includes("korrigiert") ? "font-semibold text-primary" : ""}>{e.text}</span>
            </li>
          ))}
        </ol>
      )}
      {(eintraege?.length ?? 0) > 8 && <button type="button" onClick={() => setAlle(!alle)} className="mt-2 text-sm font-semibold text-primary underline underline-offset-4">{alle ? "Weniger anzeigen" : `Alle ${eintraege!.length} Einträge anzeigen`}</button>}
    </Card>
  );
}
