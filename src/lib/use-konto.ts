"use client";
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { db } from "./supabase";

export type Konto = { ok: boolean; name?: string; status?: "wartend" | "aktiv" | "gesperrt"; rolle?: "mitglied" | "admin"; titel?: string | null };

/** Aktuelle Anmeldung und Freischaltungsstatus. */
export function useKonto() {
  const [session, setSession] = useState<Session | null>(null);
  const [konto, setKonto] = useState<Konto | null>(null);
  const [bereit, setBereit] = useState(false);
  useEffect(() => {
    db.auth.getSession().then(({ data }) => { setSession(data.session); setBereit(true); });
    const { data } = db.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    let aus = false;
    if (!session) { const t = setTimeout(() => setKonto(null), 0); return () => clearTimeout(t); }
    db.rpc("mein_konto").then(({ data }) => { if (!aus) setKonto(data as Konto | null); });
    return () => { aus = true; };
  }, [session]);
  return { session, konto, bereit, aktiv: konto?.status === "aktiv" };
}
