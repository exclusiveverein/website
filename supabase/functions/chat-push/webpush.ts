// Web Push ohne Bibliothek, nur mit WebCrypto (läuft in Deno und Node):
// VAPID nach RFC 8292 und Verschlüsselung „aes128gcm“ nach RFC 8188/8291.
const enc = new TextEncoder();

export const b64u = (b: Uint8Array) => {
  let s = "";
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
export const vonB64u = (s: string) => {
  const t = s.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(t + "=".repeat((4 - (t.length % 4)) % 4)), (c) => c.charCodeAt(0));
};
const verbinde = (...teile: Uint8Array[]) => {
  const r = new Uint8Array(teile.reduce((n, t) => n + t.length, 0));
  let o = 0;
  for (const t of teile) { r.set(t, o); o += t.length; }
  return r;
};
async function hmac(schluessel: Uint8Array, daten: Uint8Array) {
  const k = await crypto.subtle.importKey("raw", schluessel, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, daten));
}

export type Vapid = { oeffentlich: string; privat: string; kontakt: string };
export type Abo = { endpoint: string; p256dh: string; auth: string };

/** Authorization-Kopf mit signiertem JWT (ES256) für den Push-Dienst des Endpunkts. */
export async function vapidKopf(endpoint: string, v: Vapid) {
  const pub = vonB64u(v.oeffentlich);
  const jwk = { kty: "EC", crv: "P-256", d: v.privat, x: b64u(pub.slice(1, 33)), y: b64u(pub.slice(33, 65)), ext: true };
  const k = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const kopf = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const inhalt = b64u(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: v.kontakt })));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, k, enc.encode(`${kopf}.${inhalt}`)));
  return `vapid t=${kopf}.${inhalt}.${b64u(sig)}, k=${v.oeffentlich}`;
}

/** Verschlüsselt den Text für genau ein Abo (ein Datensatz, rs 4096). Nur das Gerät kann ihn lesen. */
export async function verschluesseln(abo: Abo, text: string) {
  const uaPub = vonB64u(abo.p256dh), geheim = vonB64u(abo.auth);
  const sender = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]) as CryptoKeyPair;
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", sender.publicKey));
  const ua = await crypto.subtle.importKey("raw", uaPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: ua }, sender.privateKey, 256));
  const prkKey = await hmac(geheim, ecdh);
  const ikm = await hmac(prkKey, verbinde(enc.encode("WebPush: info\0"), uaPub, asPub, new Uint8Array([1])));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, enc.encode("Content-Encoding: aes128gcm\0\x01"))).slice(0, 16);
  const nonce = (await hmac(prk, enc.encode("Content-Encoding: nonce\0\x01"))).slice(0, 12);
  const k = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const chiffre = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, k, verbinde(enc.encode(text), new Uint8Array([2]))));
  const rs = new Uint8Array(4);
  new DataView(rs.buffer).setUint32(0, 4096);
  return verbinde(salt, rs, new Uint8Array([asPub.length]), asPub, chiffre);
}

/** Schickt eine Nachricht an ein Abo. Gibt den HTTP-Status zurück (404/410 = Abo ist weg). */
export async function senden(abo: Abo, text: string, v: Vapid, ttl = 3600) {
  const body = await verschluesseln(abo, text);
  const r = await fetch(abo.endpoint, {
    method: "POST",
    headers: { Authorization: await vapidKopf(abo.endpoint, v), "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: String(ttl), Urgency: "high" },
    body,
  });
  return r.status;
}
