"use client";
import { useCallback, useEffect, useState } from "react";
import { Bestaetigen } from "@/components/ui/bestaetigen";
import { db } from "@/lib/supabase";

export const EMOJIS = ["❤️", "😂", "🔥", "🍺", "👍"] as const;
type Reaktion = { emoji: string; anzahl: number; ich: boolean; namen: string[] | string | null };
const namenVon = (n: Reaktion["namen"]) => (Array.isArray(n) ? n : String(n ?? "").split(", ")).filter(Boolean);
type Kommentar = { id: number; text: string; zeit: string; name: string; eigen: boolean };
type Details = { ok: boolean; fehler?: string; titel?: string | null; reaktionen?: Reaktion[]; kommentare?: Kommentar[] };
export type Kurz = { titel?: string | null; reaktionen?: number; kommentare?: number };
type Antwort = { ok: boolean; fehler?: string };

const zeitText = (z: string) => {
  const d = new Date(z);
  const min = Math.round((Date.now() - d.getTime()) / 60000);
  if (min < 1) return "gerade eben";
  if (min < 60) return `vor ${min} Min.`;
  if (min < 60 * 24) return `vor ${Math.round(min / 60)} Std.`;
  return d.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
};

/** Titel, Zähler für Reaktionen und Kommentare zu vielen Fotos auf einmal. */
export function useFotoUebersicht(pfade: string[]) {
  const [daten, setDaten] = useState<Record<string, Kurz>>({});
  const schluessel = pfade.join("|");
  const laden = useCallback(async () => {
    if (!schluessel) { setDaten({}); return; }
    const { data } = await db.rpc("fotos_uebersicht", { pfade: schluessel.split("|") });
    setDaten((data as Record<string, Kurz> | null) ?? {});
  }, [schluessel]);
  useEffect(() => { const t = setTimeout(laden, 0); return () => clearTimeout(t); }, [laden]);
  return { daten, neuLaden: laden };
}

/** Kleine Zeile unter einem Vorschaubild: Titel, Herzen, Kommentare. */
export function FotoZeile({ info }: { info?: Kurz }) {
  if (!info?.titel && !info?.reaktionen && !info?.kommentare) return null;
  return (
    <span className="mt-1 flex items-center gap-2 text-xs">
      {info.titel && <span className="min-w-0 flex-1 truncate font-semibold">{info.titel}</span>}
      {!!info.reaktionen && <span className="shrink-0 text-muted tabular-nums">❤️ {info.reaktionen}</span>}
      {!!info.kommentare && <span className="shrink-0 text-muted tabular-nums">💬 {info.kommentare}</span>}
    </span>
  );
}

/** Seitenleiste in der Vollbildansicht: Titel (Admins), Reaktionen und Kommentare wie bei Instagram. */
export function FotoSocial({ pfad, admin, geaendert }: { pfad: string; admin: boolean; geaendert?: () => void }) {
  const [d, setD] = useState<Details | null>(null);
  const [text, setText] = useState("");
  const [titel, setTitel] = useState<string | null>(null);
  const [fehler, setFehler] = useState("");
  const [sendet, setSendet] = useState(false);

  const laden = useCallback(async () => {
    const { data, error } = await db.rpc("foto_details", { pfad });
    const r = data as Details | null;
    if (error || !r?.ok) { setFehler(r?.fehler ?? "Kommentare konnten nicht geladen werden"); setD({ ok: false }); return; }
    setD(r);
  }, [pfad]);
  useEffect(() => { const t = setTimeout(() => { setD(null); setTitel(null); setText(""); setFehler(""); laden(); }, 0); return () => clearTimeout(t); }, [laden]);

  async function aktion(was: string, daten: { [k: string]: string | number }) {
    setFehler("");
    const r = (await db.rpc("foto_aktion", { was, d: daten })).data as Antwort | null;
    if (!r?.ok) { setFehler(r?.fehler ?? "Verbindungsfehler"); return false; }
    await laden(); geaendert?.();
    return true;
  }

  const reaktionen = new Map((d?.reaktionen ?? []).map((r) => [r.emoji, r]));
  return (
    <div className="grid gap-4 p-4 text-sm">
      <div>
        {titel === null ? (
          <div className="flex items-start justify-between gap-3">
            <p className={d?.titel ? "breit text-lg leading-tight" : "text-white/50"}>{d === null ? "Lädt …" : d.titel || (admin ? "Noch kein Titel" : "")}</p>
            {admin && d?.ok && <button type="button" className="shrink-0 font-semibold text-white underline underline-offset-4" onClick={() => setTitel(d.titel ?? "")}>{d.titel ? "Titel ändern" : "Titel setzen"}</button>}
          </div>
        ) : (
          <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (await aktion("titel", { pfad, titel: titel.trim() })) setTitel(null); }}>
            <input autoFocus value={titel} onChange={(e) => setTitel(e.target.value)} maxLength={120} aria-label="Titel des Fotos" placeholder="Titel, leer lässt ihn weg"
              className="kante-s min-w-0 flex-1 bg-white/10 px-3 py-2 text-white placeholder:text-white/40 focus:outline-2 focus:outline-white" />
            <button className="kante-s brand px-3 font-semibold">Speichern</button>
            <button type="button" className="px-2 text-white/70" onClick={() => setTitel(null)}>Abbrechen</button>
          </form>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Reaktionen">
        {EMOJIS.map((e) => {
          const r = reaktionen.get(e);
          return (
            <button key={e} type="button" disabled={!d?.ok} aria-pressed={!!r?.ich} title={r ? namenVon(r.namen).join(", ") : undefined} onClick={() => aktion("reagieren", { pfad, emoji: e })}
              className={`kante-s flex items-center gap-1.5 px-2.5 py-1.5 text-base transition-colors ${r?.ich ? "brand" : "bg-white/10 hover:bg-white/20"}`}>
              <span aria-hidden>{e}</span>{!!r?.anzahl && <span className="text-sm font-semibold tabular-nums">{r.anzahl}</span>}
            </button>
          );
        })}
      </div>
      {(d?.reaktionen ?? []).some((r) => r.anzahl) && (
        <p className="-mt-2 text-xs text-white/55">{[...new Set((d?.reaktionen ?? []).flatMap((r) => namenVon(r.namen)))].join(", ")}</p>
      )}

      <div className="border-t border-white/15 pt-3">
        <p className="mb-2 font-semibold">Kommentare{d?.kommentare?.length ? ` (${d.kommentare.length})` : ""}</p>
        {d === null ? <p className="text-white/50">Lädt …</p> : !d.kommentare?.length ? <p className="text-white/50">Noch keine Kommentare. Schreib den ersten.</p> : (
          <ul className="grid gap-3">
            {d.kommentare.map((k) => (
              <li key={k.id}>
                <p><b className="text-[#ff3b3f]">{k.name}</b> <span className="whitespace-pre-wrap break-words">{k.text}</span></p>
                <p className="mt-0.5 flex gap-3 text-xs text-white/50">
                  <span>{zeitText(k.zeit)}</span>
                  {(k.eigen || admin) && (
                    <Bestaetigen titel="Kommentar löschen" frage="Der Kommentar wird für alle entfernt." aktion="Löschen" onBestaetigt={() => { aktion("kommentar_loeschen", { id: k.id }); }}
                      ausloeser={(auf) => <button type="button" onClick={auf} className="underline underline-offset-2 hover:text-white">Löschen</button>} />
                  )}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>

      <form className="flex gap-2" onSubmit={async (e) => {
        e.preventDefault();
        if (!text.trim() || sendet) return;
        setSendet(true);
        if (await aktion("kommentieren", { pfad, text: text.trim() })) setText("");
        setSendet(false);
      }}>
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} aria-label="Kommentar schreiben" placeholder="Kommentar schreiben …" disabled={!d?.ok}
          className="kante-s min-w-0 flex-1 bg-white/10 px-3 py-2 text-white placeholder:text-white/40 focus:outline-2 focus:outline-white" />
        <button disabled={!text.trim() || sendet} className="kante-s brand px-3 font-semibold disabled:opacity-40">Senden</button>
      </form>
      {fehler && <p role="alert" className="text-[#ff6b6b]">{fehler}</p>}
    </div>
  );
}
