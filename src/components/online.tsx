"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { db } from "@/lib/supabase";
import { useKonto } from "@/lib/use-konto";
import { cn } from "@/lib/utils";

type Person = { id: string; name: string };
const kuerzel = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";

/** Wer gerade auf der Seite ist. Nur fuer freigeschaltete Mitglieder sichtbar (privater Realtime-Kanal). */
export function Online() {
  const { session, konto, aktiv } = useKonto();
  const [leute, setLeute] = useState<Person[]>([]);
  const [offen, setOffen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aktiv || !session) return;
    let kanal: ReturnType<typeof db.channel> | null = null;
    (async () => {
      await db.realtime.setAuth(session.access_token);
      kanal = db.channel("mitglieder-online", { config: { private: true, presence: { key: session.user.id } } });
      kanal.on("presence", { event: "sync" }, () => {
        const s = kanal!.presenceState<{ name: string }>();
        setLeute(Object.entries(s).map(([id, v]) => ({ id, name: v[0]?.name ?? "" })).sort((a, b) => a.name.localeCompare(b.name)));
      }).subscribe((st) => { if (st === "SUBSCRIBED") kanal!.track({ name: konto?.name || session.user.email?.split("@")[0] || "Mitglied" }); });
    })();
    return () => { if (kanal) db.removeChannel(kanal); setLeute([]); };
  }, [aktiv, session, konto?.name]);

  useEffect(() => {
    if (!offen) return;
    const zu = (e: MouseEvent | KeyboardEvent) => { if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOffen(false); };
    document.addEventListener("mousedown", zu); document.addEventListener("keydown", zu);
    return () => { document.removeEventListener("mousedown", zu); document.removeEventListener("keydown", zu); };
  }, [offen]);

  if (!aktiv || !leute.length) return null;
  const ich = session?.user.id;
  return (
    <div ref={box} className="relative">
      <button type="button" aria-expanded={offen} aria-label={`${leute.length} Mitglieder online`} onClick={() => setOffen((o) => !o)} className="flex items-center gap-2 rounded-full py-1 pl-1 pr-2 hover:bg-white/10">
        <span className="flex -space-x-2">
          {leute.slice(0, 3).map((p) => (
            <span key={p.id} title={p.name} className={cn("grid size-8 place-items-center rounded-full border-2 border-black text-xs font-bold", p.id === ich ? "bg-white text-black" : "brand text-white")}>{kuerzel(p.name)}</span>
          ))}
        </span>
        <span className="flex items-center gap-1.5 text-sm font-semibold text-white"><span className="size-2 rounded-full bg-[#3ddc84]" aria-hidden />{leute.length}</span>
      </button>
      {offen && (
        <div className="kante absolute right-0 top-full z-40 mt-2 w-64 bg-card p-4 text-foreground shadow-lg">
          <p className="breit mb-2">Gerade online</p>
          <ul className="grid gap-2">
            {leute.map((p) => (
              <li key={p.id} className="flex items-center gap-2">
                <span className={cn("grid size-7 place-items-center rounded-full text-[11px] font-bold", p.id === ich ? "bg-foreground text-background" : "brand text-white")}>{kuerzel(p.name)}</span>
                <span>{p.name}{p.id === ich && <span className="text-muted"> (du)</span>}</span>
              </li>
            ))}
          </ul>
          <Link href="/intern" className="mt-3 inline-block text-sm font-semibold text-primary underline underline-offset-4" onClick={() => setOffen(false)}>Zum Mitgliederbereich</Link>
        </div>
      )}
    </div>
  );
}
