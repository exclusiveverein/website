"use client";
import { useCallback, useEffect, useState } from "react";
import { Bestaetigen } from "@/components/ui/bestaetigen";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { db } from "@/lib/supabase";
import type { Tables } from "@/lib/database.types";

type Antwort = { ok: boolean; fehler?: string };
const datum = (d: string) => new Date(d).toLocaleDateString("de-DE");

/** Fuer Admins: Turniere loeschen und ewige Sieger pflegen. */
export function AdminExtras({ setMeldung }: { setMeldung: (m: string) => void }) {
  const [turniere, setTurniere] = useState<Tables<"turniere">[]>([]);
  const [sieger, setSieger] = useState<Tables<"sieger">[]>([]);
  const laden = useCallback(async () => {
    const [a, b] = await Promise.all([db.from("turniere").select("*").order("created_at", { ascending: false }), db.from("sieger").select("*").order("datum", { ascending: false })]);
    setTurniere(a.data ?? []); setSieger(b.data ?? []);
  }, []);
  useEffect(() => { const t = setTimeout(laden, 0); return () => clearTimeout(t); }, [laden]);
  const pruefen = (r: Antwort | null) => { if (r?.ok) { setMeldung(""); laden(); return true; } setMeldung(r?.fehler ?? "Verbindungsfehler"); return false; };

  return (
    <>
      <Card title="Turniere verwalten">
        <p className="mb-2 text-sm text-muted">Auslosen und Ergebnisse geht ohne Anmeldung auf der Startseite. Löschen nur hier. Turniere, deren Name mit „TEST“ beginnt, zählen nicht für die Sieger.</p>
        {!turniere.length ? <p className="text-muted">Noch keine Turniere.</p> : (
          <ul>
            {turniere.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-border py-2">
                <span>{t.name} <small className="block text-muted">ausgelost am {datum(t.created_at)} · {({ anmeldung: "Anmeldung", gruppen: "Gruppenphase", ko: "K.-o.-Runde", fertig: "beendet" } as Record<string, string>)[t.status]}</small></span>
                <Bestaetigen titel="Turnier löschen" frage={`„${t.name}“ wird mit allen Teams, Ergebnissen und dem Verlauf endgültig gelöscht.`} aktion="Endgültig löschen"
                  onBestaetigt={async () => pruefen((await db.rpc("turnier_loeschen", { id: t.id })).data as Antwort | null)}
                  ausloeser={(auf) => <Button size="sm" variant="outline" onClick={auf}>Löschen</Button>} />
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title="Ewige Sieger pflegen">
        <form className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" onSubmit={async (e) => {
          e.preventDefault();
          const f = e.currentTarget;
          if (pruefen((await db.rpc("sieger_setzen", { d: Object.fromEntries([...new FormData(f)].map(([k, v]) => [k, String(v)])) })).data as Antwort | null)) f.reset();
        }}>
          <Input name="wettbewerb" list="wettbewerbe" placeholder="Wettbewerb, z. B. Flunkyball" required maxLength={40} />
          <datalist id="wettbewerbe"><option value="Flunkyball" /><option value="Beerpong" /></datalist>
          <Input name="datum" type="date" aria-label="Datum" required />
          <Input name="treffen" placeholder="Treffen, z. B. Camping Dörpen" maxLength={60} />
          <Input name="sieger" placeholder="Sieger (Name oder Team)" required maxLength={80} />
          <Button className="justify-self-start">Sieger eintragen</Button>
        </form>
        <ul className="mt-4">
          {sieger.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-border py-2">
              <span><b>{s.sieger}</b> <small className="block text-muted">{s.wettbewerb} · {datum(s.datum)}{s.treffen ? ` · ${s.treffen}` : ""}</small></span>
              <Bestaetigen titel="Eintrag löschen" frage={`${s.sieger} (${s.wettbewerb}, ${datum(s.datum)}) aus der Siegerliste entfernen?`} aktion="Löschen"
                onBestaetigt={async () => pruefen((await db.rpc("sieger_setzen", { d: { loeschen: s.id } })).data as Antwort | null)}
                ausloeser={(auf) => <Button size="sm" variant="outline" onClick={auf}>Löschen</Button>} />
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
