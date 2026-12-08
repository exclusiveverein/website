// Schickt dem Vorstand eine E-Mail, wenn sich jemand neu registriert hat.
// Aufgerufen vom Trigger privat.neues_konto_melden. Ohne RESEND_API_KEY passiert nichts.
// Secrets (nur in Supabase, nie im Repo): RESEND_API_KEY, optional MAIL_AN und MAIL_VON.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const SEITE = "https://exclusiveverein.github.io/website/verwaltung/";
const antwort = (daten: unknown, status = 200) =>
  new Response(JSON.stringify(daten), { status, headers: { "Content-Type": "application/json" } });
const html = (s: string) => s.replace(/[&<>"]/g, (z) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[z]!);

Deno.serve(async (req) => {
  if (req.method !== "POST") return antwort({ ok: false }, 405);
  let geheimnis = "", uid = "";
  try { ({ geheimnis, uid } = await req.json()); } catch { return antwort({ ok: false }, 400); }

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data } = await db.rpc("mail_neues_konto", { geheimnis, uid });
  if (!data?.ok) return antwort({ ok: false }, 403);

  const schluessel = Deno.env.get("RESEND_API_KEY");
  if (!schluessel) return antwort({ ok: false, grund: "RESEND_API_KEY fehlt" });

  const name = String(data.name || "Ohne Spitznamen");
  const voll = String(data.voller_name || "").trim();
  const wer = voll && voll !== name ? `${name} (${voll})` : name;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${schluessel}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: Deno.env.get("MAIL_VON") ?? "Exclusive. Website <onboarding@resend.dev>",
      to: [Deno.env.get("MAIL_AN") ?? "exclusive.verein@gmail.com"],
      subject: `Neues Konto wartet: ${name}`,
      text: `${wer}, ${data.email}, hat sich registriert und wartet auf Freischaltung.\nInsgesamt wartend: ${data.wartend}\n\nFreischalten: ${SEITE}`,
      html: `<p><b>${html(name)}</b>${voll && voll !== name ? ` (${html(voll)})` : ""}, ${html(String(data.email))}, hat sich registriert und wartet auf Freischaltung.</p><p>Insgesamt wartend: ${Number(data.wartend)}</p><p><a href="${SEITE}">Zur Verwaltung</a></p>`,
    }),
  });
  return antwort({ ok: r.ok, status: r.status });
});
