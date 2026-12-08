"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bestaetigen } from "@/components/ui/bestaetigen";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/supabase";
import { useAnsichtAlsMitglied } from "@/lib/ansicht";
import { useKonto } from "@/lib/use-konto";
import { nurEmoji, StickerAuswahl, StickerBild, stickerAus, stickerUrls } from "@/components/sticker";

const MERKEN = "chat-offen";
const lesen = () => { try { return localStorage.getItem(MERKEN) === "1"; } catch { return false; } };
const merken = (v: boolean) => { try { localStorage.setItem(MERKEN, v ? "1" : "0"); } catch { /* egal */ } };

type Nachricht = { id: number; text: string; zeit: string; von: string | null; name: string; titel?: string | null; bot?: boolean };
type Antwort = { ok: boolean; fehler?: string; ich?: string; admin?: boolean; liste?: Nachricht[] };

const uhr = (z: string) => new Date(z).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
const tag = (z: string) => {
  const d = new Date(z); const heute = new Date();
  const gestern = new Date(); gestern.setDate(heute.getDate() - 1);
  if (d.toDateString() === heute.toDateString()) return "Heute";
  if (d.toDateString() === gestern.toDateString()) return "Gestern";
  return d.toLocaleDateString("de-DE", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" });
};

/** Chatfenster unten rechts auf jeder Seite, nur für freigeschaltete Mitglieder. Einklappbar, merkt sich den Zustand. */
export function ChatFenster() {
  const { session, aktiv } = useKonto();
  const [offen, setOffen] = useState(false);
  const [ungelesen, setUngelesen] = useState(0);
  useEffect(() => { const t = setTimeout(() => setOffen(lesen()), 0); return () => clearTimeout(t); }, []);
  const neu = useCallback(() => setUngelesen((n) => n + 1), []);
  if (!aktiv || !session) return null;
  const umschalten = (v: boolean) => { setOffen(v); merken(v); if (v) setUngelesen(0); };
  return (
    <div className="fixed bottom-3 right-3 z-50 flex flex-col items-end gap-2 print:hidden max-sm:left-3">
      <Chat token={session.access_token} offen={offen} zu={() => umschalten(false)} neu={neu} />
      {!offen && (
        <button type="button" onClick={() => umschalten(true)} aria-label={`Chat öffnen${ungelesen ? `, ${ungelesen} neue Nachrichten` : ""}`}
          className="kante kante-s brand relative flex items-center gap-2 px-4 py-3 font-semibold text-white shadow-lg">
          <svg aria-hidden viewBox="0 0 24 24" className="size-5 fill-current"><path d="M4 4h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H9l-5 4v-4H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z" /></svg>
          Chat
          {ungelesen > 0 && <span className="grid min-w-6 place-items-center bg-white px-1.5 text-sm font-bold text-black tabular-nums">{ungelesen > 99 ? "99+" : ungelesen}</span>}
        </button>
      )}
    </div>
  );
}

function Chat({ token, offen, zu, neu }: { token: string; offen: boolean; zu: () => void; neu: () => void }) {
  const offenRef = useRef(offen);
  const [liste, setListe] = useState<Nachricht[] | null>(null);
  const [ich, setIch] = useState("");
  const [admin, setAdmin] = useState(false);
  const alsMitglied = useAnsichtAlsMitglied();
  const [mehr, setMehr] = useState(false);
  const [text, setText] = useState("");
  const [fehler, setFehler] = useState("");
  const [sendet, setSendet] = useState(false);
  const [auswahl, setAuswahl] = useState(false);
  const [bilder, setBilder] = useState<Record<string, string>>({});
  const feld = useRef<HTMLTextAreaElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const unten = useRef(true);
  const ichRef = useRef("");
  useEffect(() => { offenRef.current = offen; if (offen) { unten.current = true; requestAnimationFrame(() => { const b = box.current; if (b) b.scrollTop = b.scrollHeight; }); } }, [offen]);

  const nachUnten = () => requestAnimationFrame(() => { const b = box.current; if (b) b.scrollTop = b.scrollHeight; });

  const laden = useCallback(async () => {
    const r = (await db.rpc("chat_laden", {})).data as Antwort | null;
    if (!r?.ok) { setFehler(r?.fehler ?? "Chat konnte nicht geladen werden"); setListe([]); return; }
    setListe(r.liste ?? []); setIch(r.ich ?? ""); ichRef.current = r.ich ?? ""; setAdmin(!!r.admin); setMehr((r.liste ?? []).length === 50);
    nachUnten();
  }, []);

  useEffect(() => {
    let kanal: ReturnType<typeof db.channel> | null = null;
    let aus = false;
    (async () => {
      await db.realtime.setAuth(token);
      if (aus) return;
      kanal = db.channel("mitglieder-chat", { config: { private: true } })
        .on("broadcast", { event: "neu" }, ({ payload }) => {
          const n = payload as Nachricht;
          setListe((l) => (l && !l.some((x) => x.id === n.id) ? [...l, n] : l));
          if (!offenRef.current && n.von !== ichRef.current) neu();
          if (unten.current) nachUnten();
        })
        .on("broadcast", { event: "weg" }, ({ payload }) => setListe((l) => l?.filter((x) => x.id !== (payload as { id: number }).id) ?? l))
        .subscribe((st) => { if (st === "SUBSCRIBED") laden(); });
    })();
    const t = setTimeout(laden, 0);
    return () => { aus = true; clearTimeout(t); if (kanal) db.removeChannel(kanal); };
  }, [token, laden, neu]);

  async function aeltere() {
    if (!liste?.length) return;
    const b = box.current; const hoehe = b?.scrollHeight ?? 0;
    const r = (await db.rpc("chat_laden", { vor: liste[0].id })).data as Antwort | null;
    if (!r?.ok) return;
    setListe((l) => [...(r.liste ?? []), ...(l ?? [])]); setMehr((r.liste ?? []).length === 50);
    requestAnimationFrame(() => { if (b) b.scrollTop = b.scrollHeight - hoehe; });
  }

  // Adressen der eigenen Sticker in den Nachrichten holen
  useEffect(() => {
    const fehlen = (liste ?? []).map((n) => stickerAus(n.text)).filter((s) => s?.art === "eigen" && !bilder[s.id]).map((s) => s!.id);
    if (!fehlen.length) return;
    let aus = false;
    stickerUrls(fehlen).then((u) => { if (!aus) setBilder((b) => ({ ...b, ...u })); });
    return () => { aus = true; };
  }, [liste, bilder]);

  function emojiEinfuegen(em: string) {
    const f = feld.current;
    const a = f?.selectionStart ?? text.length, z = f?.selectionEnd ?? text.length;
    setText(text.slice(0, a) + em + text.slice(z));
    requestAnimationFrame(() => { if (f) { f.selectionStart = f.selectionEnd = a + em.length; } });
  }

  async function stickerSenden(t: string) {
    setFehler("");
    const r = (await db.rpc("chat_senden", { text: t })).data as Antwort | null;
    if (r?.ok) { setAuswahl(false); unten.current = true; nachUnten(); } else setFehler(r?.fehler ?? "Sticker konnte nicht gesendet werden");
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
    <section aria-label="Chat" className={`kante relative ${offen ? "flex" : "hidden"} `+"h-[min(560px,calc(100dvh-90px))] w-full flex-col bg-card text-foreground shadow-2xl sm:w-[380px]"}>
      <div className="flex items-center justify-between gap-2 bg-black px-4 py-2.5 text-white">
        <span className="breit">Chat</span>
        <button type="button" onClick={zu} aria-label="Chat einklappen" className="grid size-8 place-items-center hover:bg-white/15">
          <svg aria-hidden viewBox="0 0 24 24" className="size-5 fill-none stroke-current stroke-2"><path d="M6 9l6 6 6-6" /></svg>
        </button>
      </div>
      <div ref={box} onScroll={(e) => { const b = e.currentTarget; unten.current = b.scrollHeight - b.scrollTop - b.clientHeight < 60; }}
        className="min-h-0 flex-1 overflow-y-auto bg-foreground/[.04] p-3" aria-live="polite" aria-label="Nachrichten">
        {mehr && <div className="mb-3 text-center"><Button size="sm" variant="outline" onClick={aeltere}>Ältere Nachrichten laden</Button></div>}
        {liste === null ? <p className="text-muted">Lädt …</p>
          : !liste.length ? <p className="grid h-full place-items-center text-center text-muted">Noch keine Nachrichten. Schreib die erste.</p>
          : (
            <ol className="grid gap-1.5">
              {liste.map((n, i) => {
                const eigen = n.von === ich;
                const neuerTag = i === 0 || tag(liste[i - 1].zeit) !== tag(n.zeit);
                const gleicher = !neuerTag && liste[i - 1].von === n.von;
                if (n.bot) return (
                  <li key={n.id} className="grid">
                    {neuerTag && <span className="my-2 justify-self-center text-xs font-semibold text-muted">{tag(n.zeit)}</span>}
                    <div className="kante kante-s my-1.5 justify-self-center border-l-4 border-primary bg-black px-4 py-2.5 text-center text-white">
                      <p className="breit text-sm">{n.text}</p>
                      <span className="mt-0.5 flex items-center justify-center gap-2 text-[11px] text-white/60 tabular-nums">
                        {uhr(n.zeit)}
                        {admin && !alsMitglied && (
                          <Bestaetigen titel="Nachricht löschen" frage="Die Nachricht wird für alle entfernt." aktion="Löschen"
                            onBestaetigt={async () => { await db.rpc("chat_loeschen", { id: n.id }); setListe((l) => l?.filter((x) => x.id !== n.id) ?? l); }}
                            ausloeser={(auf) => <button type="button" onClick={auf} className="underline underline-offset-2">Löschen</button>} />
                        )}
                      </span>
                    </div>
                  </li>
                );
                const st = stickerAus(n.text);
                const gross = !st && nurEmoji(n.text);
                const loeschen = (eigen || (admin && !alsMitglied)) && (
                  <Bestaetigen titel="Nachricht löschen" frage="Die Nachricht wird für alle entfernt." aktion="Löschen"
                    onBestaetigt={async () => { await db.rpc("chat_loeschen", { id: n.id }); setListe((l) => l?.filter((x) => x.id !== n.id) ?? l); }}
                    ausloeser={(auf) => <button type="button" onClick={auf} className="underline underline-offset-2 opacity-0 focus:opacity-100 group-hover:opacity-100 max-lg:opacity-100">Löschen</button>} />
                );
                if (st || gross) return (
                  <li key={n.id} className="grid">
                    {neuerTag && <span className="my-2 justify-self-center text-xs font-semibold text-muted">{tag(n.zeit)}</span>}
                    <div className={`group grid ${eigen ? "justify-self-end justify-items-end" : "justify-self-start justify-items-start"} ${gleicher ? "" : "mt-1.5"}`}>
                      {!eigen && !gleicher && <span className="mb-0.5 block text-sm font-bold text-primary">{n.name}</span>}
                      {st ? <StickerBild art={st.art} id={st.id} url={bilder[st.id]} /> : <p className="text-5xl leading-tight">{n.text}</p>}
                      <span className="mt-0.5 flex items-center gap-2 text-[11px] text-muted tabular-nums">{loeschen}{uhr(n.zeit)}</span>
                    </div>
                  </li>
                );
                return (
                  <li key={n.id} className="grid">
                    {neuerTag && <span className="my-2 justify-self-center text-xs font-semibold text-muted">{tag(n.zeit)}</span>}
                    <div className={`group max-w-[85%] ${eigen ? "justify-self-end" : "justify-self-start"} ${gleicher ? "" : "mt-1.5"}`}>
                      {!eigen && !gleicher && <span className="mb-0.5 block text-sm font-bold text-primary">{n.name}</span>}
                      <div className={`kante-s px-3 py-2 ${eigen ? "brand text-white" : "bg-card"}`}>
                        <p className="whitespace-pre-wrap break-words">{n.text}</p>
                        <span className={`mt-0.5 flex items-center justify-end gap-2 text-[11px] tabular-nums ${eigen ? "text-white/70" : "text-muted"}`}>
                          {loeschen}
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
      {auswahl && <StickerAuswahl ich={ich} admin={admin && !alsMitglied} emoji={emojiEinfuegen} sticker={stickerSenden} zu={() => setAuswahl(false)} />}
      <form className="flex gap-2 border-t border-border p-2" onSubmit={senden}>
        <button type="button" onClick={() => setAuswahl((a) => !a)} aria-expanded={auswahl} aria-label="Emojis und Sticker"
          className={`grid h-11 w-10 shrink-0 place-items-center ${auswahl ? "text-primary" : "text-muted hover:text-foreground"}`}>
          <svg aria-hidden viewBox="0 0 24 24" className="size-6 fill-none stroke-current stroke-2"><circle cx="12" cy="12" r="9" /><path d="M8 14.5c1 1.5 2.4 2.2 4 2.2s3-.7 4-2.2" strokeLinecap="round" /><path d="M9 9.5h.01M15 9.5h.01" strokeWidth="3" strokeLinecap="round" /></svg>
        </button>
        <textarea ref={feld} onFocus={() => setAuswahl((a) => a && window.matchMedia("(min-width: 640px)").matches)} value={text} onChange={(e) => setText(e.target.value)} rows={1} maxLength={2000} aria-label="Nachricht schreiben" placeholder="Nachricht schreiben …"
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }}
          className="min-h-11 min-w-0 flex-1 resize-none border-b-2 border-border bg-foreground/[.04] px-3 py-2.5 text-base outline-none focus:border-primary" />
        <Button disabled={!text.trim() || sendet} className="h-11">Senden</Button>
      </form>
      {fehler && <p role="alert" className="px-3 pb-2 text-sm font-semibold text-primary">{fehler}</p>}
    </section>
  );
}
