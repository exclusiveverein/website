"use client";
import { useCallback, useEffect, useState } from "react";
import { Bestaetigen } from "@/components/ui/bestaetigen";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { FotoSocial, FotoZeile, useFotoUebersicht } from "@/components/foto-social";
import { ZoomBild } from "@/components/ui/zoom-bild";
import { logEintragen } from "@/lib/log";
import { db } from "@/lib/supabase";

type Bild = { name: string; url: string };
const PLATZHALTER = ".ordner";
const bucket = () => db.storage.from("galerie");
const pfad = (ordner: string[], name = "") => [...ordner, name].filter(Boolean).join("/");

/** Galerie mit Ordnern und Unterordnern. Ansehen: Mitglieder; Ordner, Upload und Löschen: Admins. */
export function Galerie({ admin }: { admin: boolean }) {
  const [ordner, setOrdner] = useState<string[]>([]);
  const [unter, setUnter] = useState<string[]>([]);
  const [bilder, setBilder] = useState<Bild[] | null>(null);
  const [gross, setGross] = useState<Bild | null>(null);
  const [status, setStatus] = useState("");
  const [neu, setNeu] = useState<string | null>(null);
  const [ziele, setZiele] = useState<string[] | null>(null);
  const { daten: social, neuLaden: socialLaden } = useFotoUebersicht((bilder ?? []).map((b) => pfad(ordner, b.name)));
  const aufraeumen = (p: string) => db.rpc("foto_aktion", { was: "aufraeumen", d: { pfad: p } });

  const laden = useCallback(async () => {
    setBilder(null);
    const { data, error } = await bucket().list(pfad(ordner), { limit: 1000, sortBy: { column: "name", order: "asc" } });
    if (error) { setStatus("Galerie konnte nicht geladen werden"); setBilder([]); setUnter([]); return; }
    setUnter((data ?? []).filter((d) => !d.id && !(ordner.length === 0 && (d.name === "gruppenbilder" || d.name === "sticker"))).map((d) => d.name));
    const namen = (data ?? []).filter((d) => d.id && !d.name.startsWith(".")).map((d) => d.name).reverse();
    if (!namen.length) { setBilder([]); return; }
    const { data: urls } = await bucket().createSignedUrls(namen.map((n) => pfad(ordner, n)), 3600);
    setBilder((urls ?? []).flatMap((u, i) => (u.signedUrl ? [{ name: namen[i], url: u.signedUrl }] : [])));
  }, [ordner]);
  useEffect(() => { const t = setTimeout(laden, 0); return () => clearTimeout(t); }, [laden]);

  async function hochladen(dateien: FileList | null) {
    if (!dateien?.length) return;
    let ok = 0;
    for (const [i, f] of [...dateien].entries()) {
      setStatus(`Lade hoch: ${i + 1} von ${dateien.length}`);
      const name = `${Date.now()}-${f.name.replace(/[^\w.-]+/g, "_")}`;
      const { error } = await bucket().upload(pfad(ordner, name), f, { contentType: f.type });
      if (!error) ok++;
    }
    if (ok) logEintragen("Galerie", `${ok} ${ok === 1 ? "Foto" : "Fotos"} hochgeladen in ${ordner.length ? ordner.join(" / ") : "oberste Ebene"}`);
    setStatus(ok === dateien.length ? `${ok} ${ok === 1 ? "Foto" : "Fotos"} hochgeladen` : `${ok} von ${dateien.length} hochgeladen. Erlaubt sind JPG, PNG, WebP und HEIC bis 10 MB.`);
    laden();
  }

  async function ordnerAnlegen(e: React.FormEvent) {
    e.preventDefault();
    const name = (neu ?? "").trim().replace(/[\\/]+/g, "-").replace(/^\.+/, "");
    if (!name) return;
    if (unter.includes(name)) { setOrdner([...ordner, name]); setNeu(null); return; }
    const { error } = await bucket().upload(pfad([...ordner, name], PLATZHALTER), new Blob([""], { type: "text/plain" }), { contentType: "text/plain" });
    if (error) { setStatus("Ordner konnte nicht angelegt werden"); return; }
    logEintragen("Galerie", `Ordner angelegt: ${[...ordner, name].join(" / ")}`);
    setNeu(null); setStatus(""); setOrdner([...ordner, name]);
  }

  async function dateienUnter(p: string) {
    const alle: string[] = [];
    const sammeln = async (q: string) => {
      const { data } = await bucket().list(q, { limit: 1000 });
      for (const d of data ?? []) { if (d.id) alle.push(`${q}/${d.name}`); else await sammeln(`${q}/${d.name}`); }
    };
    await sammeln(p);
    return alle;
  }

  async function zieleLaden() {
    const hier = pfad(ordner);
    const liste: string[] = [""];
    const sammeln = async (q: string) => {
      const { data } = await bucket().list(q, { limit: 1000 });
      for (const d of data ?? []) {
        if (d.id || (!q && (d.name === "gruppenbilder" || d.name === "sticker"))) continue;
        const p = q ? `${q}/${d.name}` : d.name;
        if (p === hier || p.startsWith(`${hier}/`)) continue;
        liste.push(p); await sammeln(p);
      }
    };
    await sammeln("");
    setZiele(liste.filter((z) => z !== pfad(ordner.slice(0, -1))));
  }

  async function ordnerVerschieben(ziel: string) {
    const quelle = pfad(ordner);
    const name = ordner.at(-1)!;
    const neuerPfad = ziel ? `${ziel}/${name}` : name;
    setZiele(null); setStatus("Verschiebe …");
    const dateien = await dateienUnter(quelle);
    let fehler = 0;
    for (const d of dateien) { const { error } = await bucket().move(d, neuerPfad + d.slice(quelle.length)); if (error) fehler++; }
    await db.rpc("foto_aktion", { was: "umziehen", d: { alt: quelle, neu: neuerPfad } });
    logEintragen("Galerie", `Ordner verschoben: ${quelle.split("/").join(" / ")} → ${neuerPfad.split("/").join(" / ")}`);
    setStatus(fehler ? `${fehler} Dateien konnten nicht verschoben werden.` : `„${name}“ liegt jetzt in ${ziel ? `„${ziel.split("/").join(" / ")}“` : "der obersten Ebene"}.`);
    setOrdner(neuerPfad.split("/"));
  }

  async function ordnerLoeschen() {
    const alle = await dateienUnter(pfad(ordner));
    for (let i = 0; i < alle.length; i += 100) await bucket().remove(alle.slice(i, i + 100));
    await aufraeumen(pfad(ordner));
    logEintragen("Galerie", `Ordner gelöscht: ${ordner.join(" / ")} (${alle.length} Dateien)`);
    setOrdner(ordner.slice(0, -1));
  }

  return (
    <Card title="Galerie">
      <nav aria-label="Ordnerpfad" className="mb-3 flex flex-wrap items-center gap-1 text-sm">
        <button type="button" onClick={() => setOrdner([])} className={ordner.length ? "font-semibold text-primary underline underline-offset-4" : "font-semibold"}>Alle Ordner</button>
        {ordner.map((o, i) => (
          <span key={i} className="flex items-center gap-1">
            <span className="text-muted" aria-hidden>/</span>
            <button type="button" onClick={() => setOrdner(ordner.slice(0, i + 1))} className={i < ordner.length - 1 ? "font-semibold text-primary underline underline-offset-4" : "font-semibold"}>{o}</button>
          </span>
        ))}
      </nav>

      {admin && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <label className="inline-flex">
            <input type="file" accept="image/jpeg,image/png,image/webp,image/heic" multiple className="sr-only" onChange={(e) => { hochladen(e.target.files); e.target.value = ""; }} />
            <span className="kante kante-s brand inline-flex h-9 cursor-pointer items-center px-3.5 text-sm font-semibold text-white">Fotos hochladen{ordner.length ? ` in „${ordner.at(-1)}“` : ""}</span>
          </label>
          {neu === null
            ? <Button size="sm" variant="outline" onClick={() => setNeu("")}>{ordner.length ? "Unterordner anlegen" : "Ordner anlegen"}</Button>
            : (
              <form onSubmit={ordnerAnlegen} className="flex flex-wrap gap-2">
                <Input autoFocus aria-label="Name des Ordners" placeholder="z. B. Silvester 2026" maxLength={60} value={neu} onChange={(e) => setNeu(e.target.value)} className="h-9" />
                <Button size="sm">Anlegen</Button>
                <Button size="sm" variant="outline" type="button" onClick={() => setNeu(null)}>Abbrechen</Button>
              </form>
            )}
          {ordner.length > 0 && (
            <Bestaetigen titel="Ordner löschen" frage={`„${ordner.at(-1)}“ wird mit allen Unterordnern und Fotos für alle Mitglieder gelöscht.`} aktion="Ordner löschen" onBestaetigt={ordnerLoeschen}
              ausloeser={(auf) => <Button size="sm" variant="outline" onClick={auf}>Ordner löschen</Button>} />
          )}
          {ordner.length > 0 && <Button size="sm" variant="outline" onClick={zieleLaden}>Ordner verschieben</Button>}
        </div>
      )}
      {ziele && (
        <div className="kante kante-s mb-4 bg-foreground/[.05] p-4">
          <p className="mb-2 font-semibold">„{ordner.at(-1)}“ verschieben nach:</p>
          <ul className="grid gap-1">
            {ziele.map((z) => (
              <li key={z || "oben"}><button type="button" onClick={() => ordnerVerschieben(z)} className="w-full px-2 py-1.5 text-left hover:bg-foreground/[.08]">{z ? z.split("/").join(" / ") : "Oberste Ebene"}</button></li>
            ))}
          </ul>
          <Button size="sm" variant="outline" className="mt-2" onClick={() => setZiele(null)}>Abbrechen</Button>
        </div>
      )}
      {status && <p role="status" className="mb-3 text-sm text-muted">{status}</p>}

      {unter.length > 0 && (
        <ul className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {unter.map((u) => (
            <li key={u}>
              <button type="button" onClick={() => setOrdner([...ordner, u])} className="kante kante-s flex w-full items-center gap-3 bg-foreground/[.06] p-3 text-left font-semibold hover:bg-foreground/[.12]">
                <svg aria-hidden viewBox="0 0 24 24" className="size-6 shrink-0 fill-primary"><path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></svg>
                <span className="min-w-0">{u}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {bilder === null ? <p className="text-muted">Lädt Fotos …</p>
        : !bilder.length ? (!unter.length && <p className="text-muted">{ordner.length ? "In diesem Ordner sind noch keine Fotos." : "Noch keine Fotos."}{admin ? " Lege einen Ordner an und lade Fotos hoch." : " Der Vorstand lädt sie hier hoch."}</p>)
        : (
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {bilder.map((b) => (
              <li key={b.name}>
                <button type="button" onClick={() => setGross(b)} className="block w-full">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={b.url} alt={social[pfad(ordner, b.name)]?.titel ?? ""} loading="lazy" className="kante kante-s aspect-[4/3] w-full object-cover" />
                </button>
                <FotoZeile info={social[pfad(ordner, b.name)]} />
              </li>
            ))}
          </ul>
        )}

      {gross && (
        <ZoomBild url={gross.url} titel={ordner.at(-1) ?? "Galerie"} schliessen={() => setGross(null)}
          seite={<FotoSocial pfad={pfad(ordner, gross.name)} admin={admin} geaendert={socialLaden} />} aktionen={<>
          <Button asChild variant="outline" size="sm" className="bg-white/15 text-white"><a href={gross.url} download={gross.name}>Herunterladen</a></Button>
          {admin && <Bestaetigen titel="Foto löschen" frage="Das Foto wird für alle Mitglieder entfernt." aktion="Löschen" onBestaetigt={async () => { await bucket().remove([pfad(ordner, gross.name)]); await aufraeumen(pfad(ordner, gross.name)); logEintragen("Galerie", `Foto gelöscht: ${pfad(ordner, gross.name)}`); setGross(null); laden(); }} ausloeser={(auf) => <Button variant="outline" size="sm" className="bg-white/15 text-white" onClick={auf}>Löschen</Button>} />}
        </>} />
      )}
    </Card>
  );
}
