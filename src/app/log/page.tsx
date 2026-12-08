"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { db } from "@/lib/supabase";
import { useKonto } from "@/lib/use-konto";
import { cn } from "@/lib/utils";

type Eintrag = { id: number; zeit: string; wer: string; bereich: string; text: string; details: Record<string, [unknown, unknown]> | null };
type Antwort = { ok: boolean; fehler?: string; bereiche?: string[]; liste?: Eintrag[] };

const tag = (z: string) => {
  const d = new Date(z), heute = new Date(), gestern = new Date(); gestern.setDate(heute.getDate() - 1);
  if (d.toDateString() === heute.toDateString()) return "Heute";
  if (d.toDateString() === gestern.toDateString()) return "Gestern";
  return d.toLocaleDateString("de-DE", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" });
};
const uhr = (z: string) => new Date(z).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
const wert = (v: unknown) => v === null || v === undefined || v === "" ? "leer" : Array.isArray(v) ? v.join(", ") || "leer" : typeof v === "object" ? JSON.stringify(v) : String(v);
const FELD: Record<string, string> = { name: "Name", voller_name: "Voller Name", status: "Status", rolle: "Rolle", titel: "Titel", text: "Text", urheber: "Urheber", tage: "Tage", sieger: "Sieger", wettbewerb: "Spiel", treffen: "Treffen", datum: "Datum", modus: "Turnierform", tische: "Tische" };

/** Änderungsprotokoll: wer hat wann was über die Seite geändert. Nur für den Vorstand. */
export default function Log() {
  const { session, konto, bereit } = useKonto();
  const admin = konto?.status === "aktiv" && konto.rolle === "admin";
  const [liste, setListe] = useState<Eintrag[] | null>(null);
  const [bereiche, setBereiche] = useState<string[]>([]);
  const [bereich, setBereich] = useState<string | null>(null);
  const [suche, setSuche] = useState("");
  const [frage, setFrage] = useState("");
  const [mehr, setMehr] = useState(false);
  const [fehler, setFehler] = useState("");

  const laden = useCallback(async (vor?: number) => {
    const r = (await db.rpc("log_laden", { vor, bereich: bereich ?? undefined, suche: frage || undefined })).data as Antwort | null;
    if (!r?.ok) { setFehler(r?.fehler ?? "Log konnte nicht geladen werden"); setListe((l) => l ?? []); return; }
    setFehler(""); setBereiche(r.bereiche ?? []);
    setListe((l) => (vor ? [...(l ?? []), ...(r.liste ?? [])] : r.liste ?? []));
    setMehr((r.liste ?? []).length === 100);
  }, [bereich, frage]);

  useEffect(() => { if (!admin) return; const t = setTimeout(() => laden(), 0); return () => clearTimeout(t); }, [admin, laden]);
  useEffect(() => { const t = setTimeout(() => setFrage(suche.trim()), 350); return () => clearTimeout(t); }, [suche]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="breit text-4xl">Log</h1>
      <p className="mb-6 mt-2 max-w-prose text-muted">Alles, was über die Seite geändert wurde: wer, wann, was. Änderungen direkt in der Datenbank stehen als „Direkt in der Datenbank“.</p>
      {!bereit || (session && !konto) ? <p className="text-muted">Lädt …</p>
        : !admin ? <Card title="Nur für den Vorstand"><p>Das Log sieht nur der Vorstand. <Link className="font-semibold text-primary underline underline-offset-4" href="/">Zur Startseite</Link></p></Card>
        : (
          <>
            <div className="mb-5 grid gap-3">
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Nach Bereich filtern">
                {[null, ...bereiche].map((b) => (
                  <button key={b ?? "alle"} type="button" aria-pressed={bereich === b} onClick={() => { setBereich(b); setListe(null); }}
                    className={cn("kante kante-s px-3 py-1.5 text-sm font-semibold", bereich === b ? "brand text-white" : "bg-card hover:bg-foreground/[.06]")}>{b ?? "Alle"}</button>
                ))}
              </div>
              <Input type="search" value={suche} onChange={(e) => setSuche(e.target.value)} placeholder="Suchen nach Name oder Text" aria-label="Log durchsuchen" className="h-10 max-w-sm" />
            </div>
            {fehler && <p role="alert" className="mb-4 font-semibold text-primary">{fehler}</p>}
            {liste === null ? <p className="text-muted">Lädt Log …</p>
              : !liste.length ? <Card><p className="text-muted">{frage || bereich ? "Nichts gefunden. Filter ändern oder Suche leeren." : "Noch keine Änderungen protokolliert."}</p></Card>
              : (
                <ol className="grid gap-6">
                  {[...new Set(liste.map((e) => tag(e.zeit)))].map((t) => (
                    <li key={t}>
                      <h2 className="breit mb-2 text-lg">{t}</h2>
                      <ol className="kante bg-card">
                        {liste.filter((e) => tag(e.zeit) === t).map((e) => (
                          <li key={e.id} className="grid grid-cols-[3.25rem_minmax(0,1fr)] gap-x-3 border-b border-border px-4 py-2.5 last:border-b-0">
                            <time dateTime={e.zeit} className="pt-0.5 text-sm text-muted tabular-nums">{uhr(e.zeit)}</time>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-primary">{e.bereich}</p>
                              <p className="break-words"><b>{e.wer}</b> <span className="text-foreground/85">{e.text}</span></p>
                              {e.details && Object.keys(e.details).length > 0 && (
                                <details className="mt-1 text-sm">
                                  <summary className="cursor-pointer text-muted">Änderung im Detail</summary>
                                  <dl className="mt-1 grid grid-cols-[max-content_minmax(0,1fr)] gap-x-3 gap-y-0.5">
                                    {Object.entries(e.details).map(([k, [vorher, nachher]]) => (
                                      <div key={k} className="contents">
                                        <dt className="text-muted">{FELD[k] ?? k}</dt>
                                        <dd className="break-words"><s className="text-muted">{wert(vorher)}</s> → {wert(nachher)}</dd>
                                      </div>
                                    ))}
                                  </dl>
                                </details>
                              )}
                            </div>
                          </li>
                        ))}
                      </ol>
                    </li>
                  ))}
                </ol>
              )}
            {mehr && <Button variant="outline" className="mt-6" onClick={() => laden(liste?.at(-1)?.id)}>Ältere Einträge laden</Button>}
          </>
        )}
    </div>
  );
}
