// Push-Benachrichtigungen für den Chat. Aufgerufen vom Trigger privat.chat_push_melden (neue Nachricht)
// und von public.push_probe (Probe an ein Gerät), beide mit dem Geheimnis aus privat.config.
// Die VAPID-Schlüssel erzeugt die Funktion beim ersten Aufruf selbst und legt sie in privat.config ab.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { b64u, senden, type Abo } from "./webpush.ts";

const SEITE = "https://exclusiveverein.github.io/website/?chat=1";
// Kontakt für die Push-Dienste (RFC 8292 erlaubt eine https-Adresse)
const KONTAKT = "https://exclusiveverein.github.io/website/";
const antwort = (daten: unknown, status = 200) =>
  new Response(JSON.stringify(daten), { status, headers: { "Content-Type": "application/json" } });

type Schluessel = { ok: boolean; oeffentlich: string | null; privat: string | null };

Deno.serve(async (req) => {
  if (req.method !== "POST") return antwort({ ok: false }, 405);
  let geheimnis = "", id: number | null = null, probe: string | null = null, init = false;
  try { ({ geheimnis, id = null, probe = null, init = false } = await req.json()); } catch { return antwort({ ok: false }, 400); }

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  let { data: v } = await db.rpc("push_vapid", { geheimnis }) as { data: Schluessel | null };
  if (!v?.ok) return antwort({ ok: false }, 403);
  if (!v.oeffentlich || !v.privat) {
    const paar = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]) as CryptoKeyPair;
    const jwk = await crypto.subtle.exportKey("jwk", paar.privateKey);
    const roh = new Uint8Array(await crypto.subtle.exportKey("raw", paar.publicKey));
    ({ data: v } = await db.rpc("push_vapid_setzen", { geheimnis, oeffentlich_neu: b64u(roh), privat_neu: jwk.d }) as { data: Schluessel | null });
    if (!v?.oeffentlich || !v.privat) return antwort({ ok: false, grund: "Schlüssel fehlen" }, 500);
  }
  if (init) return antwort({ ok: true });

  const { data } = await db.rpc("push_ziele", { geheimnis, chat_id: id, probe_endpunkt: probe });
  if (!data?.ok) return antwort({ ok: false }, 403);
  const ziele = (data.ziele ?? []) as Abo[];
  const nutzlast = JSON.stringify({ titel: data.titel, text: data.text, url: SEITE, tag: probe ? "probe" : "chat" });
  const vapid = { oeffentlich: v.oeffentlich, privat: v.privat, kontakt: KONTAKT };
  const weg: string[] = [];
  let gesendet = 0;
  await Promise.all(ziele.map(async (z) => {
    try {
      const status = await senden(z, nutzlast, vapid);
      if (status === 404 || status === 410) weg.push(z.endpoint);
      else if (status < 300) gesendet++;
      else console.error("Push abgelehnt", status, new URL(z.endpoint).host);
    } catch (e) { console.error("Push fehlgeschlagen", String(e)); }
  }));
  if (weg.length) await db.rpc("push_weg", { geheimnis, endpunkte: weg });
  return antwort({ ok: true, gesendet, weg: weg.length, ziele: ziele.length });
});
