"use client";
import { useCallback, useEffect, useState } from "react";
import { Bestaetigen } from "@/components/ui/bestaetigen";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { db } from "@/lib/supabase";

type Bild = { name: string; url: string };

/** Fotos aus dem privaten Bucket „galerie“. Ansehen: Mitglieder, hochladen und löschen: Admins. */
export function Galerie({ admin }: { admin: boolean }) {
  const [bilder, setBilder] = useState<Bild[] | null>(null);
  const [gross, setGross] = useState<Bild | null>(null);
  const [status, setStatus] = useState("");

  const laden = useCallback(async () => {
    const { data, error } = await db.storage.from("galerie").list("", { limit: 500, sortBy: { column: "created_at", order: "desc" } });
    if (error) { setStatus("Galerie konnte nicht geladen werden"); setBilder([]); return; }
    const namen = (data ?? []).filter((d) => d.id).map((d) => d.name);
    if (!namen.length) { setBilder([]); return; }
    const { data: urls } = await db.storage.from("galerie").createSignedUrls(namen, 3600);
    setBilder((urls ?? []).flatMap((u, i) => (u.signedUrl ? [{ name: namen[i], url: u.signedUrl }] : [])));
  }, []);
  useEffect(() => { const t = setTimeout(laden, 0); return () => clearTimeout(t); }, [laden]);

  async function hochladen(dateien: FileList | null) {
    if (!dateien?.length) return;
    let ok = 0;
    for (const [i, f] of [...dateien].entries()) {
      setStatus(`Lade hoch: ${i + 1} von ${dateien.length}`);
      const name = `${Date.now()}-${f.name.replace(/[^\w.-]+/g, "_")}`;
      const { error } = await db.storage.from("galerie").upload(name, f, { contentType: f.type });
      if (!error) ok++;
    }
    setStatus(ok === dateien.length ? `${ok} ${ok === 1 ? "Foto" : "Fotos"} hochgeladen` : `${ok} von ${dateien.length} hochgeladen. Erlaubt sind JPG, PNG, WebP und HEIC bis 10 MB.`);
    laden();
  }

  return (
    <Card title="Galerie">
      {admin && (
        <label className="mb-4 inline-flex">
          <input type="file" accept="image/jpeg,image/png,image/webp,image/heic" multiple className="sr-only" onChange={(e) => { hochladen(e.target.files); e.target.value = ""; }} />
          <span className="kante kante-s brand inline-flex h-9 cursor-pointer items-center px-3.5 text-sm font-semibold text-white">Fotos hochladen</span>
        </label>
      )}
      {status && <p role="status" className="mb-3 text-sm text-muted">{status}</p>}
      {bilder === null ? <p className="text-muted">Lädt Fotos …</p>
        : !bilder.length ? <p className="text-muted">Noch keine Fotos.{admin ? " Lade die ersten hoch." : " Der Vorstand lädt sie hier hoch."}</p>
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
            {admin && <Bestaetigen titel="Foto löschen" frage="Das Foto wird für alle Mitglieder entfernt." aktion="Löschen" onBestaetigt={async () => { await db.storage.from("galerie").remove([gross.name]); setGross(null); laden(); }} ausloeser={(auf) => <Button variant="outline" size="sm" className="bg-white/15 text-white" onClick={auf}>Löschen</Button>} />}
            <Button size="sm" onClick={() => setGross(null)}>Schließen</Button>
          </div>
        </div>
      )}
    </Card>
  );
}
