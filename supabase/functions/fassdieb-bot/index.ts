// Zug eines Fassdieb-Bots. Die Leitung des Raums ruft die Funktion; Karten und Lösung sieht nur diese Funktion
// (über service_role), nie ein Gerät. Schritt "start": anklagen, wenn der Bot sicher ist, sonst Wunschorte liefern.
// Schritt "raum": im Ort `ort` verdächtigen. Ergebnisse gehen in die Datenbank, zurück kommt nur, was alle sehen dürfen.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { entscheiden, type Sicht } from "./logik.ts";

const KOPF = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const antwort = (daten: unknown, status = 200) => new Response(JSON.stringify(daten), { status, headers: { ...KOPF, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: KOPF });
  if (req.method !== "POST") return antwort({ ok: false }, 405);
  const url = Deno.env.get("SUPABASE_URL")!;
  // Nur freigeschaltete Mitglieder
  const nutzer = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
  const { data: mitglied } = await nutzer.rpc("ist_mitglied");
  if (mitglied !== true) return antwort({ ok: false, fehler: "Nur für Mitglieder" }, 403);

  let raum: unknown, zug: unknown, schritt: unknown, ort: unknown;
  try { ({ raum, zug, schritt, ort } = await req.json()); } catch { return antwort({ ok: false, fehler: "Anfrage ungültig" }, 400); }
  if (typeof raum !== "string" || !/^\d{4}$/.test(raum) || typeof zug !== "number" || !Number.isInteger(zug) || (schritt !== "start" && schritt !== "raum")) return antwort({ ok: false, fehler: "Anfrage ungültig" }, 400);
  if (schritt === "raum" && (typeof ort !== "number" || !Number.isInteger(ort) || ort < 0 || ort > 8)) return antwort({ ok: false, fehler: "Ort ungültig" }, 400);

  const db = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: sicht } = await db.rpc("fd_bot_sicht", { raum, zug });
  if (!sicht?.ok) return antwort({ ok: false, fehler: sicht?.fehler ?? "Gerade kein Bot am Zug" });
  if (schritt === "raum" && sicht.verdacht_gemacht) return antwort({ ok: false, fehler: "In diesem Zug schon verdächtigt" });

  const e = entscheiden(sicht as Sicht, schritt, schritt === "raum" ? (ort as number) : null);
  if (e.typ === "ziel") return antwort({ ok: true, typ: "ziel", orte: e.orte });
  if (e.typ === "anklage") {
    const { data } = await db.rpc("fd_bot_anklage", { raum, zug, karten: e.karten });
    return antwort({ ok: !!data?.ok, typ: "anklage", richtig: data?.richtig ?? null, fehler: data?.fehler });
  }
  const { data } = await db.rpc("fd_bot_verdacht", { raum, zug, karten: e.karten });
  return antwort({ ok: !!data?.ok, typ: "verdacht", zeiger: data?.zeiger ?? null, fehler: data?.fehler });
});
