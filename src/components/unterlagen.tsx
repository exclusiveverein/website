"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Praesentation } from "@/components/praesentation";
import { db } from "@/lib/supabase";
import { useKonto } from "@/lib/use-konto";

type Inhalt = { ok: boolean; fehler?: string; text?: string; schluessel?: string; liste?: { datei: string; titel: string; gruppe?: string }[]; teamspeak?: { adresse?: string; passwort?: string } | null };

/* Mitglieder-Inhalt (Aktuelles, Dokumente mit Schlüssel, TeamSpeak) einmal je Anmeldung laden. */
let zwischen: { fuer: string; daten: Promise<Inhalt | null> } | null = null;
function useMitgliederInhalt() {
  const { session, aktiv } = useKonto();
  const [inhalt, setInhalt] = useState<Inhalt | null>(null);
  const id = aktiv ? session?.user.id ?? "" : "";
  useEffect(() => {
    if (!id) return;
    if (zwischen?.fuer !== id) zwischen = { fuer: id, daten: Promise.resolve(db.rpc("mitglieder_inhalt")).then((r) => r.data as Inhalt | null) };
    let aus = false;
    zwischen.daten.then((d) => { if (!aus) setInhalt(d); });
    return () => { aus = true; };
  }, [id]);
  return inhalt;
}

/** Pinnwand des Vorstands, erscheint nur, wenn Text da ist. */
export function Aktuelles() {
  const inhalt = useMitgliederInhalt();
  if (!inhalt?.ok || !inhalt.text?.trim()) return null;
  return (
    <section aria-labelledby="aktuelles-titel" className="border-t-4 border-primary bg-card">
      <div className="mx-auto max-w-6xl px-4 py-8 md:px-8">
        <h2 id="aktuelles-titel" className="breit text-2xl">Aktuelles</h2>
        <p className="mt-2 max-w-prose whitespace-pre-wrap">{inhalt.text}</p>
      </div>
    </section>
  );
}

/** Vereinsunterlagen (verschlüsselte Dokumente) und TeamSpeak. */
export function Unterlagen() {
  const inhalt = useMitgliederInhalt();
  const [meldung, setMeldung] = useState("");
  if (!inhalt) return <p className="text-muted">Lädt Unterlagen …</p>;
  if (!inhalt.ok) return <p className="text-muted">{inhalt.fehler ?? "Unterlagen konnten nicht geladen werden"}</p>;
  return (
    <>
      {meldung && <p role="alert" className="kante kante-s brand mb-4 p-3 font-semibold text-white">{meldung}</p>}
      <div id="praesentation" className="scroll-mt-28 lg:scroll-mt-20"><Praesentation /></div>
      <div className="grid items-start gap-x-6 md:grid-cols-2">
        <Bereich inhalt={inhalt} setMeldung={setMeldung} />
      </div>
    </>
  );
}

function Bereich({ inhalt, setMeldung }: { inhalt: Inhalt; setMeldung: (m: string) => void }) {
  const [laedt, setLaedt] = useState("");

  async function oeffnen(datei: string, titel: string) {
    if (!inhalt.schluessel) return;
    setLaedt(datei);
    try {
      const roh = new Uint8Array(await (await fetch(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/dokumente/${datei}`)).arrayBuffer());
      const hex = inhalt.schluessel.match(/../g)!.map((h) => parseInt(h, 16));
      const key = await crypto.subtle.importKey("raw", new Uint8Array(hex), "AES-GCM", false, ["decrypt"]);
      const pdf = await crypto.subtle.decrypt({ name: "AES-GCM", iv: roh.slice(0, 12) }, key, roh.slice(12));
      const pptx = datei.endsWith("-pptx.bin");
      const url = URL.createObjectURL(new Blob([pdf], { type: pptx ? "application/vnd.openxmlformats-officedocument.presentationml.presentation" : "application/pdf" }));
      const name = titel.replace(/\s*\(.*\)\s*$/, "");
      Object.assign(document.createElement("a"), { href: url, download: `${name} Exclusive eV.${pptx ? "pptx" : "pdf"}` }).click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      setMeldung("Dokument konnte nicht geöffnet werden");
    }
    setLaedt("");
  }

  return (
    <>
      {[...new Set((inhalt.liste ?? []).map((d) => d.gruppe ?? "Dokumente"))].map((g) => (
        <Card key={g} title={g}>
          <ul>
            {(inhalt.liste ?? []).filter((d) => (d.gruppe ?? "Dokumente") === g).map((d) => {
              const typ = d.titel.match(/\((.*)\)$/)?.[1] ?? "PDF";
              return (
                <li key={d.datei} className="flex items-center justify-between gap-3 border-b border-border py-2">
                  <span>{d.titel.replace(/\s*\(.*\)$/, "")} <small className="text-muted">{typ}</small></span>
                  <Button variant="outline" size="sm" disabled={laedt === d.datei} onClick={() => oeffnen(d.datei, d.titel)}>{laedt === d.datei ? "Lädt …" : "Herunterladen"}</Button>
                </li>
              );
            })}
          </ul>
        </Card>
      ))}
      {inhalt.teamspeak?.adresse && <Teamspeak adresse={inhalt.teamspeak.adresse} passwort={inhalt.teamspeak.passwort} />}
    </>
  );
}

function Teamspeak({ adresse, passwort }: { adresse: string; passwort?: string }) {
  const [kopiert, setKopiert] = useState("");
  const kopieren = async (was: string, wert: string) => { try { await navigator.clipboard.writeText(wert); setKopiert(was); setTimeout(() => setKopiert(""), 2000); } catch { /* Zwischenablage nicht verfügbar */ } };
  const zeile = "flex flex-wrap items-center justify-between gap-2 border-b border-border py-2";
  return (
    <Card title="TeamSpeak 3">
      <p className="mb-2 text-muted">Unser Sprachserver für Abende ohne Treffen.</p>
      <div className={zeile}>
        <span><small className="block text-muted">Adresse</small><b className="break-all">{adresse}</b></span>
        <span className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => kopieren("adresse", adresse)}>{kopiert === "adresse" ? "Kopiert" : "Kopieren"}</Button>
          <Button asChild size="sm"><a href={`ts3server://${adresse}${passwort ? `?password=${encodeURIComponent(passwort)}` : ""}`}>Verbinden</a></Button>
        </span>
      </div>
      {passwort && (
        <div className={zeile}>
          <span><small className="block text-muted">Passwort</small><b>{passwort}</b></span>
          <Button size="sm" variant="outline" onClick={() => kopieren("passwort", passwort)}>{kopiert === "passwort" ? "Kopiert" : "Kopieren"}</Button>
        </div>
      )}
      <p className="mt-2 text-xs text-muted">„Verbinden“ öffnet TeamSpeak 3, wenn es installiert ist.</p>
    </Card>
  );
}
