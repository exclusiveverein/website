// Alarm-Mail an den Vorstand, wenn jemand den Köder-Schlüssel von der Fehlerseite einlöst.
// Aufgerufen von public.zugang_einloesen (höchstens alle 15 Minuten). Ohne RESEND_API_KEY passiert nichts.
// Secrets (nur in Supabase, nie im Repo): RESEND_API_KEY, optional MAIL_AN und MAIL_VON.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const LOG = "https://exclusiveverein.github.io/website/log/";
const antwort = (daten: unknown, status = 200) =>
  new Response(JSON.stringify(daten), { status, headers: { "Content-Type": "application/json" } });
const html = (s: string) => s.replace(/[&<>"]/g, (z) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[z]!);

type Eintrag = { zeit: string; wer: string; details: { ip?: string; browser?: string } };

Deno.serve(async (req) => {
  if (req.method !== "POST") return antwort({ ok: false }, 405);
  let geheimnis = "";
  try { ({ geheimnis } = await req.json()); } catch { return antwort({ ok: false }, 400); }

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data } = await db.rpc("alarm_daten", { geheimnis });
  if (!data?.ok) return antwort({ ok: false }, 403);

  const schluessel = Deno.env.get("RESEND_API_KEY");
  if (!schluessel) return antwort({ ok: false, grund: "RESEND_API_KEY fehlt" });

  const liste = (data.eintraege ?? []) as Eintrag[];
  const zeile = (e: Eintrag) => `${new Date(e.zeit).toLocaleString("de-DE", { timeZone: "Europe/Berlin" })}: ${e.wer}, IP ${e.details?.ip ?? "unbekannt"}, ${e.details?.browser ?? "Browser unbekannt"}`;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${schluessel}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: Deno.env.get("MAIL_VON") ?? "Exclusive. Website <onboarding@resend.dev>",
      to: [Deno.env.get("MAIL_AN") ?? "exclusive.verein@gmail.com"],
      subject: "Alarm: Köder-Schlüssel auf der Website eingelöst",
      text: `Jemand hat den Köder-Schlüssel aus der Spielhalle auf der Fehlerseite eingelöst. Zugriff gab es dadurch keinen.\nIn der letzten Stunde: ${data.stunde}\n\n${liste.map(zeile).join("\n")}\n\nAlle Einträge im Log: ${LOG}`,
      html: `<p>Jemand hat den Köder-Schlüssel aus der Spielhalle auf der Fehlerseite eingelöst. Zugriff gab es dadurch keinen.</p><p>In der letzten Stunde: ${Number(data.stunde)}</p><ul>${liste.map((e) => `<li>${html(zeile(e))}</li>`).join("")}</ul><p><a href="${LOG}">Zum Log</a></p>`,
    }),
  });
  return antwort({ ok: r.ok, status: r.status });
});
