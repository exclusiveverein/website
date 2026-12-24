"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { db } from "./supabase";
import { useKonto } from "./use-konto";

export type Anwesend = { tab: string; uid: string; name: string; rolle: "spieler" | "beamer"; zuletzt: number };
type Umschlag<N> = { t: "da"; tab: string; uid: string; name: string; rolle: Anwesend["rolle"] } | { t: "weg"; tab: string } | { t: "n"; uid: string; n: N };

const TAKT = 4000, WEG_NACH = 12000;

/**
 * Raum für Partyspiele über den privaten Broadcast-Kanal „party:<spiel>:<raum>“ (nur Mitglieder),
 * dazu BroadcastChannel für Fenster auf demselben Gerät. Wer da ist, melden alle Tabs alle 4 Sekunden selbst.
 */
export function useParty<N>(spiel: string, raum: string | null, rolle: Anwesend["rolle"], empfangen: (n: N, von: string) => void) {
  const { session, konto } = useKonto();
  const [verbunden, setVerbunden] = useState(false);
  const [anwesend, setAnwesend] = useState<Anwesend[]>([]);
  const senden = useRef<(u: Umschlag<N>) => void>(() => {});
  const zuhoeren = useRef(empfangen);
  useEffect(() => { zuhoeren.current = empfangen; });
  const uid = session?.user.id ?? null, name = konto?.name ?? null;

  useEffect(() => {
    if (!raum || !session || !uid || !name) return;
    let aus = false;
    const tab = Math.random().toString(36).slice(2, 10), thema = `party:${spiel}:${raum}`;
    const liste = new Map<string, Anwesend>();
    const zeigen = () => setAnwesend([...liste.values()].sort((a, b) => a.name.localeCompare(b.name, "de")));
    const an = (u: Umschlag<N>) => {
      if (u.t === "da") { const neu = !liste.has(u.tab); liste.set(u.tab, { tab: u.tab, uid: u.uid, name: u.name, rolle: u.rolle, zuletzt: Date.now() }); if (neu) { zeigen(); senden.current(ich()); } else zeigen(); }
      else if (u.t === "weg") { liste.delete(u.tab); zeigen(); }
      else zuhoeren.current(u.n, u.uid);
    };
    const ich = (): Umschlag<N> => ({ t: "da", tab, uid, name, rolle });
    liste.set(tab, { tab, uid, name, rolle, zuletzt: Date.now() }); zeigen();
    const lokal = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(thema) : null;
    if (lokal) lokal.onmessage = (e) => an(e.data as Umschlag<N>);
    let kanal: ReturnType<typeof db.channel> | null = null;
    (async () => {
      await db.realtime.setAuth(session.access_token);
      if (aus) return;
      kanal = db.channel(thema, { config: { private: true, broadcast: { self: false } } })
        .on("broadcast", { event: "p" }, ({ payload }) => an(payload as Umschlag<N>))
        .subscribe((st) => { setVerbunden(st === "SUBSCRIBED"); if (st === "SUBSCRIBED") senden.current(ich()); });
    })();
    senden.current = (u) => { lokal?.postMessage(u); void kanal?.send({ type: "broadcast", event: "p", payload: u }); };
    senden.current(ich());
    const takt = setInterval(() => {
      senden.current(ich());
      const jetzt = Date.now();
      liste.set(tab, { tab, uid, name, rolle, zuletzt: jetzt });
      for (const [k, a] of liste) if (jetzt - a.zuletzt > WEG_NACH) liste.delete(k);
      zeigen();
    }, TAKT);
    const tschuess = () => senden.current({ t: "weg", tab });
    window.addEventListener("pagehide", tschuess);
    return () => {
      aus = true; clearInterval(takt); tschuess(); window.removeEventListener("pagehide", tschuess);
      lokal?.close(); if (kanal) db.removeChannel(kanal);
      setVerbunden(false); setAnwesend([]); senden.current = () => {};
    };
  }, [spiel, raum, rolle, session, uid, name]);

  const schicken = useCallback((n: N) => { if (uid) senden.current({ t: "n", uid, n }); }, [uid]);
  return { verbunden, anwesend, uid, name, schicken };
}

/** Spieler (ohne Beamer), je Konto einmal. */
export const mitspieler = (a: Anwesend[]) => {
  const m = new Map<string, Anwesend>();
  for (const x of a) if (x.rolle === "spieler" && !m.has(x.uid)) m.set(x.uid, x);
  return [...m.values()];
};

/** Vierstelliger Raumcode. */
export const neuerRaum = () => String(1000 + Math.floor(Math.random() * 9000));

/** Silvester-Aussehen als Vorgabe vom 20.12. bis 6.1. */
export const rundUmSilvester = (d = new Date()) => (d.getMonth() === 11 && d.getDate() >= 20) || (d.getMonth() === 0 && d.getDate() <= 6);
