"use client";
import { useCallback, useEffect, useState } from "react";
import { Bestaetigen } from "@/components/ui/bestaetigen";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FotoSocial, FotoZeile, useFotoUebersicht } from "@/components/foto-social";
import { ZoomBild } from "@/components/ui/zoom-bild";
import { CHRONIK, ZEITEN } from "@/lib/chronik";
import { TERMINE } from "@/lib/termine";
import { logEintragen } from "@/lib/log";
import { db } from "@/lib/supabase";

const ORDNER = "gruppenbilder";
const zahl = (k: string) => { const [j, n] = k.split("-").map(Number); return j * 10 + n; };
/** Alle vergangenen GTs plus das nächste: Nach dem Ende eines Treffens rückt das folgende automatisch nach. */
const bis = (k: string) => {
  const heute = new Date(); heute.setHours(0, 0, 0, 0);
  const naechstes = TERMINE.find((t) => t.ende >= heute)?.gt;
  return naechstes ? zahl(k) <= zahl(naechstes) : Number(k.split("-")[0]) <= heute.getFullYear();
};
const bucket = () => db.storage.from("galerie");
type Gt = { schluessel: string; jahr: number; ort: string; zeit?: string };

/** Ein Gruppenbild pro GT, aus der Chronik abgeleitet. Hochladen und Ersetzen nur für Admins. */
export function Gruppenbilder({ admin }: { admin: boolean }) {
  const gts: Gt[] = CHRONIK.flatMap((c) => c.orte.map((ort, i) => ({ schluessel: `${c.jahr}-${i + 1}`, jahr: c.jahr, ort, zeit: ZEITEN[c.jahr]?.[i] }))).filter((g) => bis(g.schluessel)).sort((a, b) => b.jahr - a.jahr || b.schluessel.localeCompare(a.schluessel));
  const [bilder, setBilder] = useState<Record<string, { pfad: string; url: string }> | null>(null);
  const [laedt, setLaedt] = useState("");
  const [gross, setGross] = useState<(Gt & { url: string; pfad: string }) | null>(null);
  const { daten: social, neuLaden: socialLaden } = useFotoUebersicht(Object.values(bilder ?? {}).map((b) => b.pfad).sort());

  const laden = useCallback(async () => {
    const { data } = await bucket().list(ORDNER, { limit: 500 });
    const dateien = (data ?? []).filter((d) => d.id);
    if (!dateien.length) { setBilder({}); return; }
    const pfade = dateien.map((d) => `${ORDNER}/${d.name}`);
    const { data: urls } = await bucket().createSignedUrls(pfade, 3600);
    const m: Record<string, { pfad: string; url: string }> = {};
    (urls ?? []).forEach((u, i) => { if (u.signedUrl) m[dateien[i].name.replace(/\.[^.]+$/, "")] = { pfad: pfade[i], url: u.signedUrl }; });
    setBilder(m);
  }, []);
  useEffect(() => { const t = setTimeout(laden, 0); return () => clearTimeout(t); }, [laden]);

  async function hochladen(gt: Gt, f: File | undefined) {
    if (!f) return;
    setLaedt(gt.schluessel);
    const alt = bilder?.[gt.schluessel];
    if (alt) await bucket().remove([alt.pfad]);
    const endung = (f.name.split(".").pop() ?? "jpg").toLowerCase();
    const neu = `${ORDNER}/${gt.schluessel}.${endung}`;
    await bucket().upload(neu, f, { contentType: f.type, upsert: true });
    if (alt && alt.pfad !== neu) await db.rpc("foto_aktion", { was: "umziehen", d: { alt: alt.pfad, neu } });
    logEintragen("Gruppenbilder", `Gruppenbild ${alt ? "ersetzt" : "hochgeladen"}: ${gt.zeit ? `${gt.zeit} ` : ""}${gt.jahr}, ${gt.ort}`);
    setLaedt(""); laden();
  }

  const mitBild = gts.filter((g) => bilder?.[g.schluessel]).length;
  const [alle, setAlle] = useState(false);
  const sichtbar = alle ? gts : gts.slice(0, 8);
  return (
    <Card title="Gruppenbilder">
      <p className="mb-4 text-sm text-muted">Ein Foto pro GT, {mitBild} von {gts.length} sind da. Jedes Mitglied kann Bilder hochladen, ersetzen und löschen. Das nächste GT kommt automatisch dazu.</p>
      {bilder === null ? <p className="text-muted">Lädt …</p> : !sichtbar.length ? <p className="text-muted">Noch keine Gruppenbilder.</p> : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {sichtbar.map((g) => {
            const b = bilder[g.schluessel];
            const unterschrift = <span className="block text-sm leading-tight"><b className="breit block text-primary">{g.zeit ? `${g.zeit} ` : ""}{g.jahr}</b>{g.ort}</span>;
            return (
              <li key={g.schluessel} className="grid gap-1.5">
                {b ? (
                  <button type="button" onClick={() => setGross({ ...g, url: b.url, pfad: b.pfad })} className="kante kante-s relative block aspect-[4/3] overflow-hidden bg-foreground/[.06]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={b.url} alt={`Gruppenbild ${g.ort} ${g.jahr}`} loading="lazy" className="h-full w-full object-cover" />
                  </button>
                ) : (
                  <label className={`kante kante-s relative grid aspect-[4/3] place-items-center border-2 border-dashed border-border bg-foreground/[.03] cursor-pointer hover:border-primary`}>
                    {<input type="file" accept="image/jpeg,image/png,image/webp,image/heic" className="sr-only" onChange={(e) => { hochladen(g, e.target.files?.[0]); e.target.value = ""; }} />}
                    <span className="grid place-items-center gap-1 text-sm text-muted">
                      {laedt !== g.schluessel && <span aria-hidden className="text-3xl leading-none">+</span>}
                      {laedt === g.schluessel ? "Lädt hoch …" : "Bild hochladen"}
                    </span>
                  </label>
                )}
                {unterschrift}
                {b && <FotoZeile info={social[b.pfad]} />}
                {b && (
                  <span className="flex gap-2 text-xs">
                    <label className="cursor-pointer font-semibold text-primary underline underline-offset-4">
                      <input type="file" accept="image/jpeg,image/png,image/webp,image/heic" className="sr-only" onChange={(e) => { hochladen(g, e.target.files?.[0]); e.target.value = ""; }} />
                      {laedt === g.schluessel ? "Lädt …" : "Ersetzen"}
                    </label>
                    <Bestaetigen titel="Gruppenbild löschen" frage={`Das Gruppenbild von ${g.ort} (${g.zeit ? `${g.zeit} ` : ""}${g.jahr}) wird entfernt.`} aktion="Löschen" onBestaetigt={async () => { await bucket().remove([b.pfad]); await db.rpc("foto_aktion", { was: "aufraeumen", d: { pfad: b.pfad } }); logEintragen("Gruppenbilder", `Gruppenbild gelöscht: ${g.zeit ? `${g.zeit} ` : ""}${g.jahr}, ${g.ort}`); laden(); }}
                      ausloeser={(auf) => <button type="button" onClick={auf} className="text-muted underline underline-offset-4">Löschen</button>} />
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {bilder !== null && gts.length > 8 && (
        <Button variant="outline" size="sm" className="mt-4" onClick={() => setAlle((a) => !a)}>{alle ? "Weniger anzeigen" : `Alle ${gts.length} Treffen anzeigen`}</Button>
      )}
      {gross && (
        <ZoomBild url={gross.url} titel={`${gross.zeit ? `${gross.zeit} ` : ""}${gross.jahr} · ${gross.ort}`} schliessen={() => setGross(null)}
          seite={<FotoSocial pfad={gross.pfad} admin={admin} geaendert={socialLaden} />}
          aktionen={<Button asChild variant="outline" size="sm" className="bg-white/15 text-white"><a href={gross.url} download={`Gruppenbild ${gross.ort} ${gross.jahr}`}>Herunterladen</a></Button>} />
      )}
    </Card>
  );
}
