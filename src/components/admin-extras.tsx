"use client";
import { useCallback, useEffect, useState } from "react";
import { Bestaetigen } from "@/components/ui/bestaetigen";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { db } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import type { Tables } from "@/lib/database.types";

type Mitglied = { id: string; name: string; email: string; status: string; rolle: string; seit: string };
type Antwort = { ok: boolean; fehler?: string; liste?: Mitglied[] };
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
      <Aktuelles setMeldung={setMeldung} />
      <Card title="Turniere verwalten">
        <p className="mb-2 text-sm text-muted">Auslosen und Ergebnisse geht ohne Anmeldung auf der Beerpong-Seite. Löschen nur hier. Turniere, deren Name mit „TEST“ beginnt, zählen nicht für die Sieger.</p>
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

export function MitgliederVerwaltung({ ich, setMeldung }: { ich: string; setMeldung: (m: string) => void }) {
  const [liste, setListe] = useState<Mitglied[]>([]);
  const laden = useCallback(async () => {
    const r = (await db.rpc("mitglieder_liste")).data as Antwort | null;
    if (r?.ok) setListe(r.liste ?? []); else setMeldung(r?.fehler ?? "Verbindungsfehler");
  }, [setMeldung]);
  useEffect(() => { const t = setTimeout(laden, 0); return () => clearTimeout(t); }, [laden]);

  async function setzen(ziel: string, d: { status?: string; rolle?: string }) {
    const r = (await db.rpc("mitglied_setzen", { ziel, ...d })).data as Antwort | null;
    if (r?.ok) { setMeldung(""); laden(); } else setMeldung(r?.fehler ?? "Verbindungsfehler");
  }

  const wartend = liste.filter((m) => m.status === "wartend").length;
  return (
    <Card title={`Mitglieder verwalten${wartend ? ` · ${wartend} warten` : ""}`}>
      {!liste.length && <p className="text-muted">Noch keine Konten.</p>}
      <ul>
        {liste.map((m) => (
          <li key={m.id} className={cn("flex flex-wrap items-center justify-between gap-2 border-b border-border py-2", m.status === "wartend" && "font-semibold")}>
            <span>{m.name || "ohne Namen"} <small className="block font-normal text-muted">{m.email} · {m.status === "wartend" ? "wartet" : m.status}{m.rolle === "admin" ? " · Admin" : ""} · seit {new Date(m.seit).toLocaleDateString("de-DE")}</small></span>
            {m.id === ich ? <small className="text-muted">Das bist du</small> : <span className="flex flex-wrap gap-2">
              {m.status !== "aktiv" && <Button size="sm" onClick={() => setzen(m.id, { status: "aktiv" })}>Freischalten</Button>}
              {m.status !== "gesperrt" && <Bestaetigen titel={m.status === "wartend" ? "Registrierung ablehnen" : "Konto sperren"} frage={`${m.name || m.email} sieht danach keine Mitgliederinhalte mehr. Du kannst das Konto später wieder freischalten.`} aktion={m.status === "wartend" ? "Ablehnen" : "Sperren"} onBestaetigt={() => setzen(m.id, { status: "gesperrt" })} ausloeser={(auf) => <Button size="sm" variant="outline" onClick={auf}>{m.status === "wartend" ? "Ablehnen" : "Sperren"}</Button>} />}
              {m.status === "aktiv" && <Button size="sm" variant="outline" onClick={() => setzen(m.id, { rolle: m.rolle === "admin" ? "mitglied" : "admin" })}>{m.rolle === "admin" ? "Admin entziehen" : "Zum Admin machen"}</Button>}
            </span>}
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Pinnwand-Text, den freigeschaltete Mitglieder oben im Mitgliederbereich als „Aktuelles“ sehen. */
function Aktuelles({ setMeldung }: { setMeldung: (m: string) => void }) {
  const [text, setText] = useState<string | null>(null);
  const [gespeichert, setGespeichert] = useState(false);
  useEffect(() => { db.rpc("mitglieder_inhalt").then(({ data }) => setText((data as { text?: string } | null)?.text ?? "")); }, []);
  return (
    <Card title="Aktuelles für Mitglieder">
      <p className="mb-3 text-sm text-muted">Kurze Hinweise, die alle freigeschalteten Mitglieder im Mitgliederbereich sehen, zum Beispiel Fristen oder Packlisten. Leer lassen, dann erscheint nichts.</p>
      {text === null ? <p className="text-muted">Lädt …</p> : (
        <form onSubmit={async (e) => {
          e.preventDefault();
          const r = (await db.rpc("mitglieder_text_speichern", { neu: text })).data as Antwort | null;
          if (r?.ok) { setMeldung(""); setGespeichert(true); setTimeout(() => setGespeichert(false), 2500); } else setMeldung(r?.fehler ?? "Verbindungsfehler");
        }}>
          <textarea aria-label="Aktuelles für Mitglieder" placeholder="z. B. Bettwäsche bis 24.12. beim CVJM melden" className="min-h-40 w-full border-b-2 border-border bg-foreground/[.04] p-3 outline-none focus:border-primary" value={text} onChange={(e) => setText(e.target.value)} />
          <div className="mt-3 flex items-center gap-3"><Button>Speichern</Button>{gespeichert && <span role="status" className="text-sm font-semibold">Gespeichert</span>}</div>
        </form>
      )}
    </Card>
  );
}
