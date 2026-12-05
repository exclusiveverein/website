"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { db, type Antwort } from "@/lib/supabase";

export default function Intern() {
  const [code, setCode] = useState("");
  const [daten, setDaten] = useState<Antwort | null>(null);
  const [text, setText] = useState("");
  const [meldung, setMeldung] = useState("");
  const [doks, setDoks] = useState<Antwort | null>(null);
  const [laedt, setLaedt] = useState("");

  async function oeffnen(datei: string, titel: string) {
    if (!doks?.schluessel) return;
    setLaedt(datei);
    try {
      const roh = new Uint8Array(await (await fetch(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/dokumente/${datei}`)).arrayBuffer());
      const hex = doks.schluessel.match(/../g)!.map((h) => parseInt(h, 16));
      const key = await crypto.subtle.importKey("raw", new Uint8Array(hex), "AES-GCM", false, ["decrypt"]);
      const pdf = await crypto.subtle.decrypt({ name: "AES-GCM", iv: roh.slice(0, 12) }, key, roh.slice(12));
      const url = URL.createObjectURL(new Blob([pdf], { type: "application/pdf" }));
      const a = Object.assign(document.createElement("a"), { href: url, download: `${titel} Exclusive eV.pdf` });
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      setMeldung("Dokument konnte nicht geöffnet werden");
    }
    setLaedt("");
  }

  async function laden(neu?: string) {
    const { data, error } = await db.rpc("intern", { code: code.trim(), neu });
    const a = data as Antwort | null;
    if (error || !a?.ok) return setMeldung(a?.fehler ?? "Verbindungsfehler");
    setDaten(a);
    setText(a.text ?? "");
    setMeldung(neu === undefined ? "" : "Gespeichert.");
    if (neu === undefined) {
      const r = await db.rpc("dokumente", { code: code.trim() });
      setDoks((r.data as Antwort | null)?.ok ? (r.data as Antwort) : null);
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Card title="Interner Bereich">
        <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); setDaten(null); setDoks(null); laden(); }}>
          <Input type="password" required placeholder="Passwort oder Leitungs-PIN" className="flex-1" value={code} onChange={(e) => setCode(e.target.value)} />
          <Button>Öffnen</Button>
        </form>
        <p role="status" className="mt-2">{meldung}</p>
      </Card>
      {doks?.liste && doks.liste.length > 0 && (
        <Card title="Dokumente">
          <ul>
            {doks.liste.map((d) => (
              <li key={d.datei} className="flex items-center justify-between gap-3 border-b border-border py-2">
                <span>{d.titel} <small className="text-muted">PDF</small></span>
                <Button variant="outline" size="sm" disabled={laedt === d.datei} onClick={() => oeffnen(d.datei, d.titel)}>{laedt === d.datei ? "Lädt …" : "Herunterladen"}</Button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {daten && (
        <Card title="Infos für Mitglieder">
          <p className="whitespace-pre-wrap">{daten.text || "Noch keine Infos."}</p>
          {daten.leitung && (
            <>
              <textarea aria-label="Text bearbeiten" className="my-3 min-h-56 w-full rounded-md border border-border bg-background p-3" value={text} onChange={(e) => setText(e.target.value)} />
              <Button onClick={() => laden(text)}>Speichern</Button>
            </>
          )}
        </Card>
      )}
    </div>
  );
}
