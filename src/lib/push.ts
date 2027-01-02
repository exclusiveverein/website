"use client";
import { db } from "@/lib/supabase";

/** Push-Benachrichtigungen für den Chat (Web Push). Der Service Worker liegt in `public/sw.js`. */
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export type PushArt = "alle" | "erwaehnt" | "aus";
/** geht | homescreen (iPhone/iPad im Browser, erst zum Home-Bildschirm) | nein (Browser kann es nicht) | blockiert (verboten) */
export type PushLage = "geht" | "homescreen" | "nein" | "blockiert";

const istIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const alsApp = () => matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

export function pushLage(): PushLage {
  if (typeof window === "undefined") return "nein";
  if (istIos() && !alsApp()) return "homescreen";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "nein";
  if (Notification.permission === "denied") return "blockiert";
  return "geht";
}

const zuBytes = (s: string) => {
  const t = s.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(t + "=".repeat((4 - (t.length % 4)) % 4)), (c) => c.charCodeAt(0));
};
const zuText = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

function geraet() {
  const ua = navigator.userAgent;
  if (/iPhone/.test(ua)) return "iPhone";
  if (/iPad/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return "iPad";
  if (/Android/.test(ua)) return "Android";
  if (/Windows/.test(ua)) return "Windows";
  if (/Mac/.test(ua)) return "Mac";
  return /Linux/.test(ua) ? "Linux" : "Gerät";
}

async function abo() {
  if (!("serviceWorker" in navigator)) return null;
  const reg = await navigator.serviceWorker.getRegistration(`${BASE}/`);
  return reg ? reg.pushManager.getSubscription() : null;
}

type Antwort = { ok?: boolean; fehler?: string; art?: string | null; schluessel?: string | null } | null;

/** Einstellung dieses Geräts laut Datenbank. */
export async function pushStand(): Promise<PushArt> {
  if (pushLage() !== "geht" || Notification.permission !== "granted") return "aus";
  const a = await abo();
  if (!a) return "aus";
  const { data } = await db.rpc("push_stand", { endpunkt: a.endpoint });
  const art = (data as Antwort)?.art;
  return art === "alle" || art === "erwaehnt" ? art : "aus";
}

/** Schaltet Benachrichtigungen auf diesem Gerät. Gibt einen Fehlertext zurück, sonst null. */
export async function pushSetzen(art: PushArt): Promise<string | null> {
  try {
    if (art === "aus") {
      const a = await abo();
      if (a) { await db.rpc("push_abo_weg", { endpunkt: a.endpoint }); await a.unsubscribe(); }
      return null;
    }
    const lage = pushLage();
    if (lage === "homescreen") return "Am iPhone erst die Seite zum Home-Bildschirm hinzufügen.";
    if (lage === "blockiert") return "Benachrichtigungen sind für diese Seite blockiert.";
    if (lage !== "geht") return "Dieser Browser kann keine Benachrichtigungen schicken.";
    if (await Notification.requestPermission() !== "granted") return "Benachrichtigungen wurden nicht erlaubt.";
    const { data: s } = await db.rpc("push_schluessel");
    const schluessel = (s as Antwort)?.schluessel;
    if (!schluessel) return "Der Server ist noch nicht bereit, bitte später noch einmal versuchen.";
    await navigator.serviceWorker.register(`${BASE}/sw.js`, { scope: `${BASE}/` });
    const reg = await navigator.serviceWorker.ready;
    let a = await reg.pushManager.getSubscription();
    const alt = a?.options.applicationServerKey;
    if (a && (!alt || zuText(alt) !== schluessel)) { await a.unsubscribe(); a = null; }
    a ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: zuBytes(schluessel) });
    const j = a.toJSON();
    const { data } = await db.rpc("push_abo", {
      endpunkt: a.endpoint, p256dh_schluessel: j.keys?.p256dh ?? "", auth_geheim: j.keys?.auth ?? "", einstellung: art, geraet_name: geraet(),
    });
    const r = data as Antwort;
    return r?.ok ? null : r?.fehler ?? "Die Einstellung konnte nicht gespeichert werden.";
  } catch (e) {
    return `Das hat nicht geklappt (${e instanceof Error ? e.message : String(e)}).`;
  }
}

/** Schickt eine Probe-Benachrichtigung an dieses Gerät. */
export async function pushProbe(): Promise<string | null> {
  const a = await abo();
  if (!a) return "Erst Benachrichtigungen einschalten.";
  const { data } = await db.rpc("push_probe", { endpunkt: a.endpoint });
  const r = data as Antwort;
  return r?.ok ? null : r?.fehler ?? "Die Probe konnte nicht geschickt werden.";
}
