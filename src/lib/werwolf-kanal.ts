"use client";
import { useEffect, useRef, useState } from "react";
import { db } from "./supabase";
import { useKonto } from "./use-konto";
import type { Oeffentlich } from "./werwolf";

export type Nachricht = { typ: "stand"; daten: Oeffentlich } | { typ: "hallo" } | { typ: "ping" };

/**
 * Verbindung Spielleitung ↔ Beamer über den privaten Broadcast-Kanal „werwolf:<raum>“ (nur Mitglieder),
 * zusätzlich über BroadcastChannel für ein zweites Fenster auf demselben Gerät. Es geht nur der öffentliche Stand hin und her.
 */
export function useWerwolfKanal(raum: string | null, empfangen: (n: Nachricht) => void) {
  const { session } = useKonto();
  const [verbunden, setVerbunden] = useState(false);
  const senden = useRef<(n: Nachricht) => void>(() => {});
  const zuhoeren = useRef(empfangen);
  useEffect(() => { zuhoeren.current = empfangen; });

  useEffect(() => {
    if (!raum || !session) return;
    let aus = false;
    const lokal = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(`werwolf:${raum}`) : null;
    if (lokal) lokal.onmessage = (e) => zuhoeren.current(e.data as Nachricht);
    let kanal: ReturnType<typeof db.channel> | null = null;
    (async () => {
      await db.realtime.setAuth(session.access_token);
      if (aus) return;
      kanal = db.channel(`werwolf:${raum}`, { config: { private: true, broadcast: { self: false } } })
        .on("broadcast", { event: "werwolf" }, ({ payload }) => zuhoeren.current(payload as Nachricht))
        .subscribe((st) => setVerbunden(st === "SUBSCRIBED"));
    })();
    senden.current = (n) => {
      lokal?.postMessage(n);
      void kanal?.send({ type: "broadcast", event: "werwolf", payload: n });
    };
    return () => { aus = true; lokal?.close(); if (kanal) db.removeChannel(kanal); setVerbunden(false); senden.current = () => {}; };
  }, [raum, session]);

  return { verbunden, senden: (n: Nachricht) => senden.current(n) };
}
