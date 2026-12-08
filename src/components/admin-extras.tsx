"use client";
import { useCallback, useEffect, useState } from "react";
import { Bestaetigen } from "@/components/ui/bestaetigen";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, inputClass } from "@/components/ui/input";
import { CHRONIK, ZEITEN } from "@/lib/chronik";
import { db } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import type { Tables } from "@/lib/database.types";

type Mitglied = { id: string; name: string; voller_name?: string; email: string; status: string; rolle: string; titel?: string | null; seit: string };
type Antwort = { ok: boolean; fehler?: string; liste?: Mitglied[] };
const datum = (d: string) => new Date(d).toLocaleDateString("de-DE");
const MONAT: Record<string, string> = { Mai: "05-20", Herbst: "09-25", Silvester: "12-31" };
/** Alle Treffen aus der Chronik bis heute, neueste zuerst. */
const treffen = () => CHRONIK.filter((c) => c.jahr <= new Date().getFullYear()).flatMap((c) => c.orte.map((ort, i) => {
  const zeit = ZEITEN[c.jahr]?.[i];
  return { key: `${c.jahr}-${i + 1}`, label: `${c.jahr} · ${zeit ? `${zeit}, ` : ""}${ort}`, text: zeit ? `${zeit} ${ort}` : ort,
    datum: `${c.jahr}-${zeit ? MONAT[zeit] : `${String(2 + i * 3).padStart(2, "0")}-01`}` };
}).reverse());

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
        <p className="mb-2 text-sm text-muted">Auslosen und Ergebnisse geht ohne Anmeldung auf den Turnierseiten. Löschen nur hier.</p>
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
        <p className="mb-3 text-sm text-muted">Treffen wählen, dann Spiel und Turnierform, dann die Sieger eintragen.</p>
        <form className="grid gap-2 sm:grid-cols-3" onSubmit={async (e) => {
          e.preventDefault();
          const f = e.currentTarget;
          const w = Object.fromEntries([...new FormData(f)].map(([k, v]) => [k, String(v)]));
          const gt = treffen().find((t) => t.key === w.treffen);
          if (!gt) return setMeldung("Bitte ein Treffen wählen");
          if (pruefen((await db.rpc("sieger_setzen", { d: { wettbewerb: w.wettbewerb, modus: w.modus, sieger: w.sieger, treffen: gt.text, datum: gt.datum } })).data as Antwort | null)) f.reset();
        }}>
          <label className="grid gap-1 text-sm sm:col-span-3"><span className="font-semibold">Treffen</span>
            <select name="treffen" required defaultValue="" className={cn(inputClass, "w-full")}>
              <option value="" disabled>Treffen wählen</option>
              {treffen().map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm"><span className="font-semibold">Spiel</span>
            <select name="wettbewerb" required defaultValue="Flunkyball" className={cn(inputClass, "w-full")}><option>Flunkyball</option><option>Beerpong</option></select>
          </label>
          <label className="grid gap-1 text-sm"><span className="font-semibold">Turnierform</span>
            <select name="modus" required defaultValue="gruppe" className={cn(inputClass, "w-full")}><option value="gruppe">Gruppenturnier</option><option value="solo">Soloturnier</option></select>
          </label>
          <label className="grid gap-1 text-sm"><span className="font-semibold">Sieger</span>
            <Input name="sieger" placeholder="z. B. Max & Moritz" required maxLength={80} />
          </label>
          <Button className="justify-self-start">Sieger eintragen</Button>
        </form>
        <ul className="mt-4">
          {sieger.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-border py-2">
              <span><b>{s.sieger}</b> <small className="block text-muted">{s.wettbewerb}{s.modus ? ` (${s.modus === "gruppe" ? "Gruppenturnier" : "Soloturnier"})` : ""} · {datum(s.datum)}{s.treffen ? ` · ${s.treffen}` : ""}</small></span>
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
  const [titelFuer, setTitelFuer] = useState<{ id: string; titel: string } | null>(null);
  const [namenFuer, setNamenFuer] = useState<{ id: string; name: string; voller_name: string } | null>(null);
  const laden = useCallback(async () => {
    const r = (await db.rpc("mitglieder_liste")).data as Antwort | null;
    if (r?.ok) setListe(r.liste ?? []); else setMeldung(r?.fehler ?? "Verbindungsfehler");
  }, [setMeldung]);
  useEffect(() => { const t = setTimeout(laden, 0); return () => clearTimeout(t); }, [laden]);

  async function setzen(ziel: string, d: { status?: string; rolle?: string }) {
    const r = (await db.rpc("mitglied_setzen", { ziel, ...d })).data as Antwort | null;
    if (r?.ok) { setMeldung(""); laden(); } else setMeldung(r?.fehler ?? "Verbindungsfehler");
  }

  async function titelSpeichern(e: React.FormEvent) {
    e.preventDefault();
    if (!titelFuer) return;
    const r = (await db.rpc("mitglied_titel", { ziel: titelFuer.id, titel: titelFuer.titel })).data as Antwort | null;
    if (r?.ok) { setMeldung(""); setTitelFuer(null); laden(); } else setMeldung(r?.fehler ?? "Verbindungsfehler");
  }

  async function namenSpeichern(e: React.FormEvent) {
    e.preventDefault();
    if (!namenFuer) return;
    const r = (await db.rpc("mitglied_namen", { ziel: namenFuer.id, name: namenFuer.name, voller_name: namenFuer.voller_name })).data as Antwort | null;
    if (r?.ok) { setMeldung(""); setNamenFuer(null); laden(); } else setMeldung(r?.fehler ?? "Verbindungsfehler");
  }

  const wartend = liste.filter((m) => m.status === "wartend").length;
  return (
    <Card title={`Mitglieder verwalten${wartend ? ` · ${wartend} warten` : ""}`}>
      {!liste.length && <p className="text-muted">Noch keine Konten.</p>}
      <ul>
        {liste.map((m) => (
          <li key={m.id} className={cn("flex flex-wrap items-center justify-between gap-2 border-b border-border py-2", m.status === "wartend" && "font-semibold")}>
            <span>{m.name || "ohne Spitznamen"}{m.voller_name && m.voller_name !== m.name && <span className="font-normal text-muted"> · {m.voller_name}</span>} <small className="block font-normal text-muted">{m.email} · {m.status === "wartend" ? "wartet" : m.status}{m.titel ? ` · ${m.titel}` : m.rolle === "admin" ? " · Vorstand" : ""} · seit {new Date(m.seit).toLocaleDateString("de-DE")}</small></span>
            {m.id === ich ? <span className="flex flex-wrap items-center gap-2"><small className="text-muted">Das bist du</small><Button size="sm" variant="outline" onClick={() => setNamenFuer({ id: m.id, name: m.name, voller_name: m.voller_name ?? "" })}>Namen</Button><Button size="sm" variant="outline" onClick={() => setTitelFuer({ id: m.id, titel: m.titel ?? "" })}>Titel</Button></span> : <span className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => setNamenFuer({ id: m.id, name: m.name, voller_name: m.voller_name ?? "" })}>Namen</Button>
              {m.status === "aktiv" && <Button size="sm" variant="outline" onClick={() => setTitelFuer({ id: m.id, titel: m.titel ?? "" })}>Titel</Button>}
              {m.status !== "aktiv" && <Button size="sm" onClick={() => setzen(m.id, { status: "aktiv" })}>Freischalten</Button>}
              {m.status !== "gesperrt" && <Bestaetigen titel={m.status === "wartend" ? "Registrierung ablehnen" : "Konto sperren"} frage={`${m.name || m.email} sieht danach keine Mitgliederinhalte mehr. Du kannst das Konto später wieder freischalten.`} aktion={m.status === "wartend" ? "Ablehnen" : "Sperren"} onBestaetigt={() => setzen(m.id, { status: "gesperrt" })} ausloeser={(auf) => <Button size="sm" variant="outline" onClick={auf}>{m.status === "wartend" ? "Ablehnen" : "Sperren"}</Button>} />}
              {m.status === "aktiv" && <Button size="sm" variant="outline" onClick={() => setzen(m.id, { rolle: m.rolle === "admin" ? "mitglied" : "admin" })}>{m.rolle === "admin" ? "Vorstandsrechte entziehen" : "Vorstandsrechte geben"}</Button>}
            </span>}
            {namenFuer?.id === m.id && (
              <form onSubmit={namenSpeichern} className="grid w-full gap-2 pb-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto]">
                <Input autoFocus aria-label="Spitzname (überall sichtbar)" placeholder="Spitzname (überall sichtbar)" maxLength={40} required value={namenFuer.name} onChange={(e) => setNamenFuer({ ...namenFuer, name: e.target.value })} className="h-9" />
                <Input aria-label="Vor- und Nachname (nur Vorstand)" placeholder="Vor- und Nachname (nur Vorstand)" maxLength={80} value={namenFuer.voller_name} onChange={(e) => setNamenFuer({ ...namenFuer, voller_name: e.target.value })} className="h-9" />
                <Button size="sm">Speichern</Button>
                <Button size="sm" variant="outline" type="button" onClick={() => setNamenFuer(null)}>Abbrechen</Button>
              </form>
            )}
            {titelFuer?.id === m.id && (
              <form onSubmit={titelSpeichern} className="flex w-full flex-wrap gap-2 pb-1">
                <Input autoFocus aria-label={`Titel für ${m.name}`} placeholder="z. B. Vorstand, Kassenwart (leer = keiner)" maxLength={40} value={titelFuer.titel} onChange={(e) => setTitelFuer({ ...titelFuer, titel: e.target.value })} className="h-9 min-w-0 flex-1" />
                <Button size="sm">Speichern</Button>
                <Button size="sm" variant="outline" type="button" onClick={() => setTitelFuer(null)}>Abbrechen</Button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Pinnwand-Text, den freigeschaltete Mitglieder oben auf der Startseite als „Aktuelles“ sehen. */
function Aktuelles({ setMeldung }: { setMeldung: (m: string) => void }) {
  const [text, setText] = useState<string | null>(null);
  const [gespeichert, setGespeichert] = useState(false);
  useEffect(() => { db.rpc("mitglieder_inhalt").then(({ data }) => setText((data as { text?: string } | null)?.text ?? "")); }, []);
  return (
    <Card title="Aktuelles für Mitglieder">
      <p className="mb-3 text-sm text-muted">Kurze Hinweise, die alle freigeschalteten Mitglieder oben auf der Startseite sehen, zum Beispiel Fristen oder Packlisten. Leer lassen, dann erscheint nichts.</p>
      {text === null ? <p className="text-muted">Lädt …</p> : (
        <form onSubmit={async (e) => {
          e.preventDefault();
          const r = (await db.rpc("mitglieder_text_speichern", { neu: text })).data as Antwort | null;
          if (r?.ok) { setMeldung(""); setGespeichert(true); setTimeout(() => setGespeichert(false), 2500); } else setMeldung(r?.fehler ?? "Verbindungsfehler");
        }}>
          <textarea aria-label="Aktuelles für Mitglieder" placeholder="z. B. Bettwäsche bis eine Woche vorher melden" className="min-h-40 w-full border-b-2 border-border bg-foreground/[.04] p-3 outline-none focus:border-primary" value={text} onChange={(e) => setText(e.target.value)} />
          <div className="mt-3 flex items-center gap-3"><Button>Speichern</Button>{gespeichert && <span role="status" className="text-sm font-semibold">Gespeichert</span>}</div>
        </form>
      )}
    </Card>
  );
}
