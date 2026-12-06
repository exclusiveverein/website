"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { Bestaetigen } from "@/components/ui/bestaetigen";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { db } from "@/lib/supabase";

type Nachricht = { id: number; text: string; zeit: string; von: string; name: string };
type Antwort = { ok: boolean; fehler?: string; ich?: string; admin?: boolean; liste?: Nachricht[] };

const uhr = (z: string) => new Date(z).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
const tag = (z: string) => {
  const d = new Date(z); const heute = new Date();
  const gestern = new Date(); gestern.setDate(heute.getDate() - 1);
  if (d.toDateString() === heute.toDateString()) return "Heute";
  if (d.toDateString() === gestern.toDateString()) return "Gestern";
  return d.toLocaleDateString("de-DE", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" });
};

/** Interner Chat: nur freigeschaltete Mitglieder lesen und schreiben, neue Nachrichten kommen live über einen privaten Kanal. */
export function Chat({ session }: { session: Session }) {
  const [liste, setListe] = useState<Nachricht[] | null>(null);
  const [ich, setIch] = useState("");
  const [admin, setAdmin] = useState(false);
  const [mehr, setMehr] = useState(false);
  const [text, setText] = useState("");
  const [fehler, setFehler] = useState("");
  const [sendet, setSendet] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const unten = useRef(true);

  const nachUnten = () => requestAnimationFrame(() => { const b = box.current; if (b) b.scrollTop = b.scrollHeight; });

  const laden = useCallback(async () => {
    const r = (await db.rpc("chat_laden", {})).data as Antwort | null;
    if (!r?.ok) { setFehler(r?.fehler ?? "Chat konnte nicht geladen werden"); setListe([]); return; }
    setListe(r.liste ?? []); setIch(r.ich ?? ""); setAdmin(!!r.admin); setMehr((r.liste ?? []).length === 50);
    nachUnten();
  }, []);

  useEffect(() => {
    let kanal: ReturnType<typeof db.channel> | null = null;
    let aus = false;
    (async () => {
      await db.realtime.setAuth(session.access_token);
      if (aus) return;
      kanal = db.channel("mitglieder-chat", { config: { private: true } })
        .on("broadcast", { event: "neu" }, ({ payload }) => {
          const n = payload as Nachricht;
          setListe((l) => (l && !l.some((x) => x.id === n.id) ? [...l, n] : l));
          if (unten.current) nachUnten();
        })
        .on("broadcast", { event: "weg" }, ({ payload }) => setListe((l) => l?.filter((x) => x.id !== (payload as { id: number }).id) ?? l))
        .subscribe((st) => { if (st === "SUBSCRIBED") laden(); });
    })();
    const t = setTimeout(laden, 0);
    return () => { aus = true; clearTimeout(t); if (kanal) db.removeChannel(kanal); };
  }, [session.access_token, laden]);

  async function aeltere() {
    if (!liste?.length) return;
    const b = box.current; const hoehe = b?.scrollHeight ?? 0;
    const r = (await db.rpc("chat_laden", { vor: liste[0].id })).data as Antwort | null;
    if (!r?.ok) return;
    setListe((l) => [...(r.liste ?? []), ...(l ?? [])]); setMehr((r.liste ?? []).length === 50);
    requestAnimationFrame(() => { if (b) b.scrollTop = b.scrollHeight - hoehe; });
  }

  async function senden(e: React.FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t || sendet) return;
    setSendet(true); setFehler("");
    const r = (await db.rpc("chat_senden", { text: t })).data as Antwort | null;
    if (r?.ok) { setText(""); unten.current = true; nachUnten(); } else setFehler(r?.fehler ?? "Nachricht konnte nicht gesendet werden");
    setSendet(false);
  }

  return (
    <Card title="Chat">
      <div ref={box} onScroll={(e) => { const b = e.currentTarget; unten.current = b.scrollHeight - b.scrollTop - b.clientHeight < 60; }}
        className="kante kante-s h-[60vh] max-h-[520px] min-h-[300px] overflow-y-auto bg-foreground/[.04] p-3" aria-live="polite" aria-label="Nachrichten">
        {mehr && <div className="mb-3 text-center"><Button size="sm" variant="outline" onClick={aeltere}>Ältere Nachrichten laden</Button></div>}
        {liste === null ? <p className="text-muted">Lädt …</p>
          : !liste.length ? <p className="grid h-full place-items-center text-center text-muted">Noch keine Nachrichten. Schreib die erste.</p>
          : (
            <ol className="grid gap-1.5">
              {liste.map((n, i) => {
                const eigen = n.von === ich;
                const neuerTag = i === 0 || tag(liste[i - 1].zeit) !== tag(n.zeit);
                const gleicher = !neuerTag && liste[i - 1].von === n.von;
                return (
                  <li key={n.id} className="grid">
                    {neuerTag && <span className="my-2 justify-self-center text-xs font-semibold text-muted">{tag(n.zeit)}</span>}
                    <div className={`group max-w-[85%] ${eigen ? "justify-self-end" : "justify-self-start"} ${gleicher ? "" : "mt-1.5"}`}>
                      {!eigen && !gleicher && <span className="mb-0.5 block text-xs font-semibold text-primary">{n.name}</span>}
                      <div className={`kante-s px-3 py-2 ${eigen ? "brand text-white" : "bg-card"}`}>
                        <p className="whitespace-pre-wrap break-words">{n.text}</p>
                        <span className={`mt-0.5 flex items-center justify-end gap-2 text-[11px] tabular-nums ${eigen ? "text-white/70" : "text-muted"}`}>
                          {(eigen || admin) && (
                            <Bestaetigen titel="Nachricht löschen" frage="Die Nachricht wird für alle entfernt." aktion="Löschen"
                              onBestaetigt={async () => { await db.rpc("chat_loeschen", { id: n.id }); setListe((l) => l?.filter((x) => x.id !== n.id) ?? l); }}
                              ausloeser={(auf) => <button type="button" onClick={auf} className="underline underline-offset-2 opacity-0 focus:opacity-100 group-hover:opacity-100 max-lg:opacity-100">Löschen</button>} />
                          )}
                          {uhr(n.zeit)}
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
      </div>
      <form className="mt-3 flex gap-2" onSubmit={senden}>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={1} maxLength={2000} aria-label="Nachricht schreiben" placeholder="Nachricht schreiben …"
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }}
          className="min-h-11 min-w-0 flex-1 resize-none border-b-2 border-border bg-foreground/[.04] px-3 py-2.5 text-base outline-none focus:border-primary" />
        <Button disabled={!text.trim() || sendet} className="h-11">Senden</Button>
      </form>
      {fehler && <p role="alert" className="mt-2 text-sm font-semibold text-primary">{fehler}</p>}
      <p className="mt-2 text-xs text-muted">Nur für freigeschaltete Mitglieder sichtbar. Eigene Nachrichten kannst du löschen.</p>
    </Card>
  );
}
