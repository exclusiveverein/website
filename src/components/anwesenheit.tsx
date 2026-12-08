"use client";
import { useCallback, useEffect, useState } from "react";
import { Bestaetigen } from "@/components/ui/bestaetigen";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { db } from "@/lib/supabase";
import { naechstesGt, TERMINE } from "@/lib/termine";
import { cn } from "@/lib/utils";

type Person = { id: number; name: string; tage: string[] };
type Antwort = { ok: boolean; fehler?: string; liste?: Person[] };

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const kurz = (d: Date) => d.toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit" });

/** Anwesenheitsliste für das nächste Treffen: wer ist an welchem Tag da. Jedes Mitglied kann alles bearbeiten. */
export function Anwesenheit({ eingebettet = false }: { eingebettet?: boolean }) {
  const gt = naechstesGt();
  const termin = TERMINE.find((t) => t.gt === gt);
  const tage: Date[] = [];
  // Ohne Abreisetag: nur die Tage, an denen man vor Ort ist
  if (termin) for (let d = new Date(termin.start); d < termin.ende; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) tage.push(d);

  const [liste, setListe] = useState<Person[] | null>(null);
  const [neu, setNeu] = useState("");
  const [fehler, setFehler] = useState("");
  const [bearbeiten, setBearbeiten] = useState(false);

  const laden = useCallback(async () => {
    if (!gt) return;
    const r = (await db.rpc("anwesenheit_laden", { gt })).data as Antwort | null;
    if (!r?.ok) { setFehler(r?.fehler ?? "Liste konnte nicht geladen werden"); setListe([]); return; }
    setListe(r.liste ?? []);
  }, [gt]);
  useEffect(() => { const t = setTimeout(laden, 0); return () => clearTimeout(t); }, [laden]);

  async function aktion(was: string, d: { [k: string]: string | number | boolean | string[] }) {
    setFehler("");
    const r = (await db.rpc("anwesenheit_aktion", { was, d })).data as Antwort | null;
    if (!r?.ok) { setFehler(r?.fehler ?? "Verbindungsfehler"); await laden(); return false; }
    await laden();
    return true;
  }

  function umschalten(p: Person, tag: string) {
    const da = !p.tage.includes(tag);
    setListe((l) => l?.map((x) => (x.id === p.id ? { ...x, tage: da ? [...x.tage, tag] : x.tage.filter((t) => t !== tag) } : x)) ?? l);
    aktion("tag", { id: p.id, tag, da });
  }

  if (!termin || !gt) return null;
  return (
    <Card title={eingebettet ? undefined : `Wer ist dabei? ${termin.name} ${termin.start.getFullYear()}`}>
      <p className="mb-3 text-sm text-muted">{eingebettet && <b className="text-foreground">{termin.name} {termin.start.getFullYear()}, </b>}{termin.zeitraum} · Antippen, um einen Tag an- oder abzuhaken. Jedes Mitglied kann die Liste bearbeiten.</p>
      {liste === null ? <p className="text-muted">Lädt Liste …</p> : (
        <div className="-mx-1 overflow-x-auto px-1">
          <table className="w-full min-w-[18rem] text-left text-sm">
            <thead>
              <tr className="text-xs text-muted">
                <th className="py-1 pr-2 font-semibold">Name</th>
                {tage.map((d) => <th key={iso(d)} className="px-0.5 py-1 text-center font-semibold leading-tight">{d.toLocaleDateString("de-DE", { weekday: "short" }).replace(".", "")}<span className="block font-normal">{d.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit" })}</span></th>)}
                {bearbeiten && <th className="w-8" />}
              </tr>
            </thead>
            <tbody>
              {liste.map((p) => (
                <tr key={p.id} className="border-t border-border">
                  <td className="py-1.5 pr-2 font-semibold">
                    {bearbeiten
                      ? <Input defaultValue={p.name} aria-label={`Name ${p.name}`} maxLength={40} className="h-8"
                          onBlur={(e) => { const n = e.target.value.trim(); if (n && n !== p.name) aktion("umbenennen", { id: p.id, name: n }); }} />
                      : p.name}
                  </td>
                  {tage.map((d) => {
                    const tag = iso(d), da = p.tage.includes(tag);
                    return (
                      <td key={tag} className="px-0.5 py-1.5 text-center">
                        <button type="button" aria-pressed={da} aria-label={`${p.name} am ${kurz(d)} ${da ? "da" : "nicht da"}`} onClick={() => umschalten(p, tag)}
                          className={cn("kante kante-s mx-auto grid size-8 place-items-center sm:size-9 font-bold transition-colors", da ? "brand text-white" : "bg-foreground/[.06] text-muted hover:bg-foreground/[.12]")}>
                          {da ? "✓" : "–"}
                        </button>
                      </td>
                    );
                  })}
                  {bearbeiten && (
                    <td className="py-1.5 text-right">
                      <Bestaetigen titel="Von der Liste nehmen" frage={`${p.name} wird von der Anwesenheitsliste entfernt.`} aktion="Entfernen" onBestaetigt={() => { aktion("loeschen", { id: p.id }); }}
                        ausloeser={(auf) => <button type="button" onClick={auf} aria-label={`${p.name} entfernen`} className="px-1 text-lg text-muted hover:text-primary">×</button>} />
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-foreground/40">
                <td className="py-2 pr-2 font-semibold">Da</td>
                {tage.map((d) => <td key={iso(d)} className="breit px-1 py-2 text-center tabular-nums">{liste.filter((p) => p.tage.includes(iso(d))).length}</td>)}
                {bearbeiten && <td />}
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      <form className="mt-4 flex flex-wrap gap-2" onSubmit={async (e) => {
        e.preventDefault();
        if (!neu.trim()) return;
        if (await aktion("neu", { gt, name: neu.trim(), tage: tage.map(iso) })) setNeu("");
      }}>
        <Input value={neu} onChange={(e) => setNeu(e.target.value)} placeholder="Name hinzufügen" aria-label="Name hinzufügen" maxLength={40} className="h-10 min-w-0 flex-1" />
        <Button disabled={!neu.trim()}>Hinzufügen</Button>
        <Button type="button" variant="outline" onClick={() => setBearbeiten(!bearbeiten)}>{bearbeiten ? "Fertig" : "Namen bearbeiten"}</Button>
      </form>
      {fehler && <p role="alert" className="mt-2 text-sm font-semibold text-primary">{fehler}</p>}
    </Card>
  );
}
