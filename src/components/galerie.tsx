"use client";
import { useCallback, useEffect, useState } from "react";
import { Bestaetigen } from "@/components/ui/bestaetigen";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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

  const laden = useCallback(async () => {
    setBilder(null);
    const { data, error } = await bucket().list(pfad(ordner), { limit: 1000, sortBy: { column: "name", order: "asc" } });
    if (error) { setStatus("Galerie konnte nicht geladen werden"); setBilder([]); setUnter([]); return; }
    setUnter((data ?? []).filter((d) => !d.id && !(ordner.length === 0 && d.name === "gruppenbilder")).map((d) => d.name));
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
    setNeu(null); setStatus(""); setOrdner([...ordner, name]);
  }

  async function ordnerLoeschen() {
    const alle: string[] = [];
    const sammeln = async (p: string) => {
      const { data } = await bucket().list(p, { limit: 1000 });
      for (const d of data ?? []) { if (d.id) alle.push(`${p}/${d.name}`); else await sammeln(`${p}/${d.name}`); }
    };
    await sammeln(pfad(ordner));
    for (let i = 0; i < alle.length; i += 100) await bucket().remove(alle.slice(i, i + 100));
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
                  <img src={b.url} alt="" loading="lazy" className="kante kante-s aspect-[4/3] w-full object-cover" />
                </button>
              </li>
            ))}
          </ul>
        )}

      {gross && (
        <div role="dialog" aria-modal="true" aria-label="Foto" className="fixed inset-0 z-50 grid place-items-center bg-black/90 p-4" onClick={() => setGross(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={gross.url} alt="" className="max-h-[80vh] max-w-full object-contain" />
          <div className="mt-3 flex gap-2" onClick={(e) => e.stopPropagation()}>
            <Button asChild variant="outline" size="sm" className="bg-white/15 text-white"><a href={gross.url} download={gross.name}>Herunterladen</a></Button>
            {admin && <Bestaetigen titel="Foto löschen" frage="Das Foto wird für alle Mitglieder entfernt." aktion="Löschen" onBestaetigt={async () => { await bucket().remove([pfad(ordner, gross.name)]); setGross(null); laden(); }} ausloeser={(auf) => <Button variant="outline" size="sm" className="bg-white/15 text-white" onClick={auf}>Löschen</Button>} />}
            <Button size="sm" onClick={() => setGross(null)}>Schließen</Button>
          </div>
        </div>
      )}
    </Card>
  );
}
