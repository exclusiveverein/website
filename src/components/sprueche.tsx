"use client";
import { useCallback, useEffect, useState } from "react";
import { Bestaetigen } from "@/components/ui/bestaetigen";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { db } from "@/lib/supabase";
import { cn } from "@/lib/utils";

type Spruch = { id: number; text: string; urheber: string | null; zeit: string; von: string; eigen: boolean; punkte: number; meine: 1 | -1 | null; hoch: string[]; runter: string[] };
type Antwort = { ok: boolean; fehler?: string; admin?: boolean; liste?: Spruch[] };

const datum = (z: string) => new Date(z).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
const namen = (l: string[]) => (l.length ? l.join(", ") : "noch niemand");

/** Beste Sprüche: jeder kann einen eintragen und hoch- oder runterwählen. Wer gewählt hat, steht im Tooltip. */
export function Sprueche({ admin: istAdmin }: { admin: boolean }) {
  const [liste, setListe] = useState<Spruch[] | null>(null);
  const [admin, setAdmin] = useState(false);
  const [sort, setSort] = useState<"beste" | "neueste">("beste");
  const [text, setText] = useState("");
  const [urheber, setUrheber] = useState("");
  const [fehler, setFehler] = useState("");
  const [offen, setOffen] = useState(false);
  const [alle, setAlle] = useState(false);

  const laden = useCallback(async () => {
    const r = (await db.rpc("sprueche_laden")).data as Antwort | null;
    if (!r?.ok) { setFehler(r?.fehler ?? "Sprüche konnten nicht geladen werden"); setListe([]); return; }
    setListe(r.liste ?? []); setAdmin(!!r.admin);
  }, []);
  useEffect(() => { const t = setTimeout(laden, 0); return () => clearTimeout(t); }, [laden]);

  async function aktion(was: string, d: { [k: string]: string | number }) {
    setFehler("");
    const r = (await db.rpc("spruch_aktion", { was, d })).data as Antwort | null;
    if (!r?.ok) { setFehler(r?.fehler ?? "Verbindungsfehler"); return false; }
    await laden();
    return true;
  }

  const sortiert = [...(liste ?? [])].sort((a, b) => sort === "beste" ? b.punkte - a.punkte || b.zeit.localeCompare(a.zeit) : b.zeit.localeCompare(a.zeit));
  const sichtbar = alle ? sortiert : sortiert.slice(0, 10);

  return (
    <Card title="Beste Sprüche">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1" role="group" aria-label="Sortierung">
          {(["beste", "neueste"] as const).map((k) => (
            <Button key={k} size="sm" variant={sort === k ? "default" : "outline"} aria-pressed={sort === k} onClick={() => setSort(k)}>{k === "beste" ? "Beste" : "Neueste"}</Button>
          ))}
        </div>
        {!offen && <Button size="sm" variant="outline" onClick={() => setOffen(true)}>Spruch eintragen</Button>}
      </div>

      {offen && (
        <form className="kante kante-s mb-4 grid gap-2 bg-foreground/[.04] p-4" onSubmit={async (e) => {
          e.preventDefault();
          if (!text.trim()) return;
          if (await aktion("neu", { text: text.trim(), urheber: urheber.trim() })) { setText(""); setUrheber(""); setOffen(false); setSort("neueste"); }
        }}>
          <label className="grid gap-1 text-sm font-semibold">Spruch
            <textarea autoFocus value={text} onChange={(e) => setText(e.target.value)} maxLength={500} rows={3} required className="border-b-2 border-border bg-background p-3 text-base font-normal outline-none focus:border-primary" />
          </label>
          <label className="grid gap-1 text-sm font-semibold">Wer hat’s gesagt? <span className="font-normal text-muted">(optional)</span>
            <Input value={urheber} onChange={(e) => setUrheber(e.target.value)} maxLength={60} className="font-normal" />
          </label>
          <div className="flex gap-2"><Button disabled={!text.trim()}>Eintragen</Button><Button type="button" variant="outline" onClick={() => setOffen(false)}>Abbrechen</Button></div>
        </form>
      )}
      {fehler && <p role="alert" className="mb-3 text-sm font-semibold text-primary">{fehler}</p>}

      {liste === null ? <p className="text-muted">Lädt Sprüche …</p> : !liste.length ? <p className="text-muted">Noch keine Sprüche. Trag den ersten ein.</p> : (
        <ol className="grid gap-3">
          {sichtbar.map((s, i) => (
            <li key={s.id} className="grid grid-cols-[auto_1fr] gap-3 border-t border-border pt-3">
              <div className="flex flex-col items-center gap-0.5">
                <button type="button" aria-label={`Hoch, bisher: ${namen(s.hoch)}`} title={`Hoch: ${namen(s.hoch)}`} aria-pressed={s.meine === 1} onClick={() => aktion("stimme", { id: s.id, wert: 1 })}
                  className={cn("kante kante-s grid size-9 place-items-center", s.meine === 1 ? "brand text-white" : "bg-foreground/[.06] hover:bg-foreground/[.12]")}>
                  <svg aria-hidden viewBox="0 0 24 24" className="size-5 fill-current"><path d="M12 5l8 10H4z" /></svg>
                </button>
                <span className={cn("breit tabular-nums", s.punkte > 0 && "text-primary")} title={`Hoch: ${namen(s.hoch)}\nRunter: ${namen(s.runter)}`}>{s.punkte}</span>
                <button type="button" aria-label={`Runter, bisher: ${namen(s.runter)}`} title={`Runter: ${namen(s.runter)}`} aria-pressed={s.meine === -1} onClick={() => aktion("stimme", { id: s.id, wert: -1 })}
                  className={cn("kante kante-s grid size-9 place-items-center", s.meine === -1 ? "bg-foreground text-background" : "bg-foreground/[.06] hover:bg-foreground/[.12]")}>
                  <svg aria-hidden viewBox="0 0 24 24" className="size-5 fill-current"><path d="M12 19L4 9h16z" /></svg>
                </button>
              </div>
              <div className="min-w-0">
                <blockquote className={cn("whitespace-pre-wrap break-words", sort === "beste" && i === 0 && s.punkte > 0 ? "breit text-xl" : "text-lg font-semibold")}>„{s.text}“</blockquote>
                {s.urheber && <p className="mt-1 font-semibold text-primary">– {s.urheber}</p>}
                <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-muted">
                  <span>Eingetragen von <b className="text-primary">{s.von}</b> am {datum(s.zeit)}</span>
                  {(s.eigen || (admin && istAdmin)) && (
                    <Bestaetigen titel="Spruch löschen" frage="Der Spruch wird mit allen Stimmen entfernt." aktion="Löschen" onBestaetigt={() => { aktion("loeschen", { id: s.id }); }}
                      ausloeser={(auf) => <button type="button" onClick={auf} className="underline underline-offset-2 hover:text-foreground">Löschen</button>} />
                  )}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
      {sortiert.length > 10 && <Button size="sm" variant="outline" className="mt-4" onClick={() => setAlle(!alle)}>{alle ? "Weniger zeigen" : `Alle ${sortiert.length} Sprüche zeigen`}</Button>}
    </Card>
  );
}
