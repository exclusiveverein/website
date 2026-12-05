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

  async function laden(neu?: string) {
    const { data, error } = await db.rpc("intern", { code: code.trim(), neu });
    const a = data as Antwort | null;
    if (error || !a?.ok) return setMeldung(a?.fehler ?? "Verbindungsfehler");
    setDaten(a);
    setText(a.text ?? "");
    setMeldung(neu === undefined ? "" : "Gespeichert.");
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Card title="Interner Bereich">
        <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); setDaten(null); laden(); }}>
          <Input type="password" required placeholder="Passwort oder Leitungs-PIN" className="flex-1" value={code} onChange={(e) => setCode(e.target.value)} />
          <Button>Öffnen</Button>
        </form>
        <p role="status" className="mt-2">{meldung}</p>
      </Card>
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
