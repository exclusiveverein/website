"use client";
import { useCallback, useEffect, useState } from "react";
import { Bestaetigen } from "@/components/ui/bestaetigen";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAnsichtAlsMitglied } from "@/lib/ansicht";
import { db } from "@/lib/supabase";
import { anwesenheitsGt, gtTitel, TERMINE } from "@/lib/termine";
import { cn } from "@/lib/utils";

type Person = { id: number; name: string; tage: string[]; vielleicht?: string[] };
type Antwort = { ok: boolean; fehler?: string; admin?: boolean; liste?: Person[]; treffen?: { gt: string; anzahl: number }[] };
type Stand = "da" | "vielleicht" | "nein";

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const kurz = (d: Date) => d.toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit" });
const standVon = (p: Person, tag: string): Stand => (p.tage.includes(tag) ? "da" : p.vielleicht?.includes(tag) ? "vielleicht" : "nein");
const NAECHSTER: Record<Stand, Stand> = { nein: "da", da: "vielleicht", vielleicht: "nein" };
const ZEICHEN: Record<Stand, string> = { da: "✓", vielleicht: "(✓)", nein: "–" };
const WORT: Record<Stand, string> = { da: "da", vielleicht: "vielleicht da", nein: "nicht da" };
const STIL: Record<Stand, string> = { da: "brand text-white", vielleicht: "bg-primary/15 text-primary ring-1 ring-inset ring-primary/40", nein: "bg-foreground/[.06] text-muted" };

/**
 * Anwesenheitsliste je Treffen: wer ist an welchem Tag da, vielleicht da oder nicht da.
 * Mit `gt` fest für ein Treffen (Treffen-Seite), ohne `gt` mit Auswahl früherer Listen.
 * Angezeigt wird das Treffen aus anwesenheitsGt() (bis einen Monat nach Ende, dann das nächste mit leerer Liste).
 * Frühere Listen bleiben in der Datenbank und lassen sich über die Auswahl ansehen. Bearbeiten darf nur der Vorstand.
 */
export function Anwesenheit({ eingebettet = false, gt: fest }: { eingebettet?: boolean; gt?: string }) {
  const aktuell = anwesenheitsGt();
  const [gewaehlt, setGewaehlt] = useState<string | null>(null);
  const gt = fest ?? gewaehlt ?? aktuell;
  const termin = TERMINE.find((t) => t.gt === gt);

  const [liste, setListe] = useState<Person[] | null>(null);
  const [treffen, setTreffen] = useState<{ gt: string; anzahl: number }[]>([]);
  const [vorstand, setVorstand] = useState(false);
  const alsMitglied = useAnsichtAlsMitglied();
  const darf = vorstand && !alsMitglied;
  const [neu, setNeu] = useState("");
  const [fehler, setFehler] = useState("");
  const [bearbeiten, setBearbeiten] = useState(false);

  // Tage: aus dem Termin (ohne Abreisetag), sonst aus den gespeicherten Einträgen
  const tage: Date[] = [];
  if (termin) for (let d = new Date(termin.start); d < termin.ende; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) tage.push(d);
  else for (const t of [...new Set((liste ?? []).flatMap((p) => [...p.tage, ...(p.vielleicht ?? [])]))].sort()) tage.push(new Date(`${t}T00:00:00`));

  const laden = useCallback(async () => {
    if (!gt) return;
    const r = (await db.rpc("anwesenheit_laden", { gt })).data as Antwort | null;
    if (!r?.ok) { setFehler(r?.fehler ?? "Liste konnte nicht geladen werden"); setListe([]); return; }
    setListe(r.liste ?? []); setTreffen(r.treffen ?? []); setVorstand(!!r.admin);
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
    const stand = NAECHSTER[standVon(p, tag)];
    const ohne = (l: string[] | undefined) => (l ?? []).filter((t) => t !== tag);
    setListe((l) => l?.map((x) => (x.id === p.id ? { ...x, tage: stand === "da" ? [...ohne(x.tage), tag] : ohne(x.tage), vielleicht: stand === "vielleicht" ? [...ohne(x.vielleicht), tag] : ohne(x.vielleicht) } : x)) ?? l);
    aktion("tag", { id: p.id, tag, stand });
  }

  if (!gt) return null;
  const titel = termin ? `${termin.name} ${termin.start.getFullYear()}` : gtTitel(gt)?.titel ?? gt;
  const andere = [...new Set([...(aktuell ? [aktuell] : []), ...treffen.map((t) => t.gt)])];
  return (
    <Card title={eingebettet ? undefined : `Wer ist dabei? ${titel}`}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <p className="text-sm text-muted">
          {eingebettet && <b className="text-foreground">{titel}{termin ? ", " : ""}</b>}{termin?.zeitraum}
          {!fest && gt !== aktuell && <span className="ml-1 font-semibold text-primary">(frühere Liste)</span>}
        </p>
        {!fest && andere.length > 1 && (
          <label className="flex items-center gap-2 text-sm">
            <span className="text-muted">Treffen</span>
            <select value={gt} onChange={(e) => { setListe(null); setBearbeiten(false); setGewaehlt(e.target.value === aktuell ? null : e.target.value); }}
              className="h-9 border-b-2 border-border bg-foreground/[.04] px-2 font-semibold outline-none focus:border-primary">
              {andere.map((g) => <option key={g} value={g}>{TERMINE.find((t) => t.gt === g)?.name ? `${TERMINE.find((t) => t.gt === g)!.name} ${TERMINE.find((t) => t.gt === g)!.start.getFullYear()}` : gtTitel(g)?.titel ?? g}{g === aktuell ? " (aktuell)" : ""}</option>)}
            </select>
          </label>
        )}
      </div>
      <p className="mb-3 text-sm text-muted">
        <span className="font-bold text-foreground">✓</span> da · <span className="font-bold text-primary">(✓)</span> vielleicht · – nicht da.{" "}
        {darf ? "Antippen wechselt der Reihe nach." : "Die Liste pflegt der Vorstand. Wer sich an- oder abmelden will, sagt ihm Bescheid."}
      </p>
      {liste === null ? <p className="text-muted">Lädt Liste …</p> : !liste.length && !darf ? <p className="text-muted">Noch niemand eingetragen.</p> : (
        <div className="-mx-1 overflow-x-auto px-1">
          <table className="w-full min-w-[18rem] text-left text-sm">
            <thead>
              <tr className="text-xs text-muted">
                <th className="py-1 pr-2 font-semibold">Name</th>
                {tage.map((d) => <th key={iso(d)} className="px-0.5 py-1 text-center font-semibold leading-tight">{d.toLocaleDateString("de-DE", { weekday: "short" }).replace(".", "")}<span className="block font-normal">{d.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit" })}</span></th>)}
                {bearbeiten && darf && <th className="w-8" />}
              </tr>
            </thead>
            <tbody>
              {liste.map((p) => (
                <tr key={p.id} className="border-t border-border">
                  <td className="py-1.5 pr-2 font-semibold">
                    {bearbeiten && darf
                      ? <Input defaultValue={p.name} aria-label={`Name ${p.name}`} maxLength={40} className="h-8"
                          onBlur={(e) => { const n = e.target.value.trim(); if (n && n !== p.name) aktion("umbenennen", { id: p.id, name: n }); }} />
                      : p.name}
                  </td>
                  {tage.map((d) => {
                    const tag = iso(d), stand = standVon(p, tag);
                    const klasse = cn("kante kante-s mx-auto grid size-8 place-items-center font-bold sm:size-9", stand === "vielleicht" && "text-xs", STIL[stand]);
                    return (
                      <td key={tag} className="px-0.5 py-1.5 text-center">
                        {darf ? (
                          <button type="button" aria-label={`${p.name} am ${kurz(d)}: ${WORT[stand]}. Antippen für ${WORT[NAECHSTER[stand]]}`} onClick={() => umschalten(p, tag)}
                            className={cn(klasse, "transition-colors", stand === "nein" && "hover:bg-foreground/[.12]")}>{ZEICHEN[stand]}</button>
                        ) : (
                          <span role="img" aria-label={`${p.name} am ${kurz(d)}: ${WORT[stand]}`} className={klasse}>{ZEICHEN[stand]}</span>
                        )}
                      </td>
                    );
                  })}
                  {bearbeiten && darf && (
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
                {tage.map((d) => {
                  const da = liste.filter((p) => p.tage.includes(iso(d))).length, vlt = liste.filter((p) => p.vielleicht?.includes(iso(d))).length;
                  return <td key={iso(d)} className="px-1 py-2 text-center tabular-nums"><span className="breit">{da}</span>{vlt > 0 && <span className="block text-xs text-primary">+{vlt} vlt.</span>}</td>;
                })}
                {bearbeiten && darf && <td />}
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      {darf && (
        <form className="mt-4 flex flex-wrap gap-2" onSubmit={async (e) => {
          e.preventDefault();
          if (!neu.trim()) return;
          if (await aktion("neu", { gt, name: neu.trim(), tage: tage.map(iso) })) setNeu("");
        }}>
          <Input value={neu} onChange={(e) => setNeu(e.target.value)} placeholder="Name hinzufügen" aria-label="Name hinzufügen" maxLength={40} className="h-10 min-w-0 flex-1" />
          <Button disabled={!neu.trim()}>Hinzufügen</Button>
          <Button type="button" variant="outline" onClick={() => setBearbeiten(!bearbeiten)}>{bearbeiten ? "Fertig" : "Namen bearbeiten"}</Button>
        </form>
      )}
      {fehler && <p role="alert" className="mt-2 text-sm font-semibold text-primary">{fehler}</p>}
    </Card>
  );
}
