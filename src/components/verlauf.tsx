"use client";
import { useCallback, useEffect, useId, useState } from "react";
import { Bestaetigen } from "@/components/ui/bestaetigen";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAnsichtAlsMitglied } from "@/lib/ansicht";
import { useKonto } from "@/lib/use-konto";
import { db } from "@/lib/supabase";
import type { Tables } from "@/lib/database.types";

const zeit = (z: string) => new Date(z).toLocaleString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** Was wann im Turnier passiert ist. Wird von der Datenbank bei jeder Aenderung geschrieben. */
export function Verlauf({ turnierId }: { turnierId: string }) {
  const [eintraege, setEintraege] = useState<Tables<"verlauf">[] | null>(null);
  const [alle, setAlle] = useState(false);
  const [bearbeiten, setBearbeiten] = useState<{ id: number; text: string } | null>(null);
  const [fehler, setFehler] = useState("");
  const { konto } = useKonto();
  const alsMitglied = useAnsichtAlsMitglied();
  const vorstand = konto?.status === "aktiv" && konto.rolle === "admin" && !alsMitglied;
  const id = useId();
  const laden = useCallback(async () => {
    const { data } = await db.from("verlauf").select("*").eq("turnier_id", turnierId).order("zeit", { ascending: false }).limit(500);
    setEintraege(data ?? []);
  }, [turnierId]);
  useEffect(() => {
    const t = setTimeout(laden, 0);
    const kanal = db.channel(`verlauf${id}`).on("postgres_changes", { event: "*", schema: "public", table: "verlauf" }, laden).subscribe();
    return () => { clearTimeout(t); db.removeChannel(kanal); };
  }, [laden, id]);

  async function aktion(was: "aendern" | "loeschen", d: { id: number; text?: string }) {
    setFehler("");
    const r = (await db.rpc("verlauf_aktion", { was, d })).data as { ok: boolean; fehler?: string } | null;
    if (!r?.ok) { setFehler(r?.fehler ?? "Verbindungsfehler"); return false; }
    await laden();
    return true;
  }

  const liste = alle ? eintraege ?? [] : (eintraege ?? []).slice(0, 8);
  return (
    <Card title="Verlauf">
      <p className="mb-3 text-sm text-muted">Jede Auslosung, jedes Ergebnis, jede Korrektur und jede Namensänderung mit Uhrzeit.</p>
      {eintraege === null ? <p className="text-muted">Lädt …</p> : !eintraege.length ? <p className="text-muted">Noch keine Einträge.</p> : (
        <ol>
          {liste.map((e) => (
            <li key={e.id} className="grid grid-cols-[8.5rem_1fr] gap-3 border-t border-border py-2 text-sm">
              <time dateTime={e.zeit} className="tabular-nums text-muted">{zeit(e.zeit)}</time>
              {bearbeiten?.id === e.id ? (
                <form className="grid min-w-0 gap-2" onSubmit={async (ev) => { ev.preventDefault(); if (await aktion("aendern", bearbeiten)) setBearbeiten(null); }}>
                  <Input autoFocus aria-label="Eintrag bearbeiten" value={bearbeiten.text} maxLength={300} onChange={(ev) => setBearbeiten({ ...bearbeiten, text: ev.target.value })} className="h-9 w-full min-w-0" />
                  <span className="flex flex-wrap gap-2">
                    <Button size="sm" disabled={!bearbeiten.text.trim()}>Speichern</Button>
                    <Button size="sm" type="button" variant="outline" onClick={() => setBearbeiten(null)}>Abbrechen</Button>
                  </span>
                </form>
              ) : (
                <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span className={e.text.includes("korrigiert") ? "font-semibold text-primary" : ""}>{e.text}</span>
                  {vorstand && (
                    <span className="flex gap-3 text-xs">
                      {!e.art || e.art === "status" ? <button type="button" className="text-muted underline underline-offset-2 hover:text-foreground" onClick={() => setBearbeiten({ id: e.id, text: e.text })}>Bearbeiten</button> : null}
                      {e.art !== "auslosung" && (
                        <Bestaetigen titel={e.art === "ergebnis" ? "Ergebnis zurücknehmen" : e.art === "name" ? "Namensänderung zurücknehmen" : "Eintrag löschen"}
                          frage={e.art === "ergebnis" ? "Das Spiel bekommt wieder den Stand davor, Tabelle und Turnierbaum passen sich an. Ging es dadurch weiter, wird das rückgängig gemacht." : e.art === "name" ? "Das Team bekommt wieder seinen alten Namen." : "Der Eintrag verschwindet für alle aus dem Verlauf. Am Turnier ändert sich nichts."}
                          aktion={e.art === "ergebnis" || e.art === "name" ? "Zurücknehmen" : "Löschen"} onBestaetigt={() => { aktion("loeschen", { id: e.id }); }}
                          ausloeser={(auf) => <button type="button" onClick={auf} className="text-muted underline underline-offset-2 hover:text-foreground">{e.art === "ergebnis" || e.art === "name" ? "Zurücknehmen" : "Löschen"}</button>} />
                      )}
                    </span>
                  )}
                </span>
              )}
            </li>
          ))}
        </ol>
      )}
      {fehler && <p role="alert" className="mt-2 text-sm font-semibold text-primary">{fehler}</p>}
      {(eintraege?.length ?? 0) > 8 && <button type="button" onClick={() => setAlle(!alle)} className="mt-2 text-sm font-semibold text-primary underline underline-offset-4">{alle ? "Weniger anzeigen" : `Alle ${eintraege!.length} Einträge anzeigen`}</button>}
    </Card>
  );
}
