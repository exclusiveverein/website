"use client";
import { useState } from "react";
import { ErgebnisDialog } from "@/components/ergebnis-dialog";
import { Turnierbaum } from "@/components/turnierbaum";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, inputClass } from "@/components/ui/input";
import type { Spiel } from "@/lib/supabase";
import { useTurniere } from "@/lib/use-turniere";

export function Auslosung() {
  const { turniere, teams, spiele, meldung, setMeldung, offen } = useTurniere();
  const [wahl, setWahl] = useState("");
  const [namen, setNamen] = useState("");
  const [spiel, setSpiel] = useState<Spiel | null>(null);
  const [laeuft, setLaeuft] = useState(false);

  const mitBaum = turniere.filter((t) => spiele.some((s) => s.turnier_id === t.id && s.phase === "ko"));
  const t = mitBaum.find((x) => x.id === wahl) ?? mitBaum[0];
  const meine = teams.filter((x) => x.turnier_id === t?.id);
  const name = (id: string | null) => teams.find((x) => x.id === id)?.name ?? "offen";
  const liste = namen.split(/[\n,;]+/).map((n) => n.trim()).filter(Boolean);

  async function losen(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (t && t.status !== "fertig" && !confirm(`„${t.name}“ läuft noch. Trotzdem ein neues Turnier auslosen? Das alte bleibt gespeichert.`)) return;
    const f = new FormData(e.currentTarget);
    setLaeuft(true);
    const a = await offen("losen", { name: String(f.get("name")), tische: Number(f.get("tische")), zweier: f.get("modus") === "zweier", namen: liste });
    setLaeuft(false);
    if (a?.id) { setWahl(a.id); document.getElementById("baum")?.scrollIntoView({ behavior: "smooth" }); }
  }

  return (
    <>
      {meldung && <p role="alert" className="brand mb-3 rounded-md p-3 text-white">{meldung}</p>}
      <Card id="auslosen" title="Bier-Pong auslosen" className="mx-auto max-w-3xl">
        <form className="flex flex-wrap gap-2" onSubmit={losen}>
          <Input name="name" placeholder="Turniername (optional)" maxLength={60} className="w-full" />
          <textarea aria-label="Namen" placeholder={"Ein Name pro Zeile, z. B.\nAlex\nSam\nKim\nToni"} value={namen} onChange={(e) => setNamen(e.target.value)} className="min-h-40 w-full rounded-md border border-border bg-background p-3" />
          <select name="modus" aria-label="Modus" className={inputClass}><option value="zweier">Zweierteams zulosen</option><option value="fertig">Jede Zeile ist ein Team</option></select>
          <select name="tische" aria-label="Tische" defaultValue="2" className={inputClass}>{[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n} Tisch{n > 1 ? "e" : ""}</option>)}</select>
          <Button disabled={laeuft || liste.length < 2}>Auslosen ({liste.length} Namen)</Button>
        </form>
      </Card>
      {t && (
        <Card id="baum" title={`Turnierbaum · ${t.name}`}>
          {mitBaum.length > 1 && <select aria-label="Turnier" className={`${inputClass} mb-3`} value={t.id} onChange={(e) => setWahl(e.target.value)}>{mitBaum.map((x) => <option key={x.id} value={x.id}>{x.name} ({new Date(x.created_at).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" })})</option>)}</select>}
          <Turnierbaum spiele={spiele.filter((s) => s.turnier_id === t.id)} name={name} waehle={(g) => { setMeldung(""); setSpiel(g); }} />
          <details className="mt-3">
            <summary className="cursor-pointer font-semibold">Teams &amp; Namen ändern</summary>
            {meine.map((m) => (
              <div key={m.id} className="flex items-center justify-between gap-2 border-b border-border py-2">
                <span>{m.name}<small className="block text-muted">{[m.spieler1, m.spieler2].filter(Boolean).join(" & ")}</small></span>
                <Button variant="outline" size="sm" onClick={() => { const neu = prompt("Neuer Teamname", m.name)?.trim(); if (neu) offen("team_name", { team_id: m.id, name: neu }); }}>Umbenennen</Button>
              </div>
            ))}
          </details>
        </Card>
      )}
      {spiel && <ErgebnisDialog spiel={spiel} name={name} meldung={meldung} schliessen={() => setSpiel(null)} speichern={async (a, b) => { if (await offen("ergebnis", { spiel_id: spiel.id, a, b })) setSpiel(null); }} />}
    </>
  );
}
