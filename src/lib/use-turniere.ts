"use client";
import { useCallback, useEffect, useId, useState } from "react";
import { db, type Antwort, type Json, type Spiel, type Team, type Turnier } from "./supabase";

async function alle<T extends "turniere" | "teams" | "spiele">(tabelle: T) {
  const out = [];
  for (let i = 0; ; i += 1000) {
    const { data, error } = await db.from(tabelle).select("*").order("id").range(i, i + 999);
    if (error) throw error;
    out.push(...data);
    if (data.length < 1000) return out;
  }
}

/** Laedt alle Turnierdaten, haelt sie per Realtime aktuell und fuehrt Aktionen ohne PIN aus. */
export function useTurniere() {
  const [turniere, setTurniere] = useState<Turnier[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [spiele, setSpiele] = useState<Spiel[]>([]);
  const [meldung, setMeldung] = useState("");
  const [geladen, setGeladen] = useState(false);
  const id = useId();

  const laden = useCallback(async () => {
    try {
      const [a, b, c] = await Promise.all([alle("turniere"), alle("teams"), alle("spiele")]);
      setTurniere((a as Turnier[]).sort((x, y) => y.created_at.localeCompare(x.created_at)));
      setTeams(b as Team[]);
      setSpiele(c as Spiel[]);
      setGeladen(true);
    } catch {
      setMeldung("Keine Verbindung zur Datenbank");
    }
  }, []);

  useEffect(() => {
    const start = setTimeout(laden, 0);
    let warte: ReturnType<typeof setTimeout>;
    const kanal = db.channel(`turnier${id}`).on("postgres_changes", { event: "*", schema: "public" }, () => {
      clearTimeout(warte);
      warte = setTimeout(laden, 300);
    }).subscribe();
    const takt = setInterval(laden, 20000);
    return () => { clearTimeout(start); clearTimeout(warte); clearInterval(takt); db.removeChannel(kanal); };
  }, [laden, id]);

  const offen = useCallback(async (was: "losen" | "losen_toepfe" | "ergebnis" | "team_name", d: Json) => {
    const { data, error } = await db.rpc("offen", { was, d });
    const a = data as Antwort | null;
    if (error || !a?.ok) { setMeldung(a?.fehler ?? "Verbindungsfehler"); return null; }
    setMeldung("");
    await laden();
    return a;
  }, [laden]);

  return { geladen, turniere, teams, spiele, meldung, setMeldung, laden, offen };
}
