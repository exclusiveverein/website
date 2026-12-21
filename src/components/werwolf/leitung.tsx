"use client";
import { useCallback, useEffect, useState } from "react";
import { Bestaetigen } from "@/components/ui/bestaetigen";
import { Button } from "@/components/ui/button";
import type { Json } from "@/lib/database.types";
import { db } from "@/lib/supabase";
import { anwesenheitsGt } from "@/lib/termine";
import { cn } from "@/lib/utils";
import {
  abstimmung, ANSAGE, bmWaehlen, heilen, hinrichten, nachtBeginnen, nachtSchritte, neuesSpiel, oeffentlich, offenErledigen, ROLLEN,
  seherSieht, tagBeginnen, verteilen, vergiften, vorschlag, weiter, woelfeWaehlen, zaehlen, type Rolle, type Spiel, type Spieler,
} from "@/lib/werwolf";
import { useWerwolfKanal } from "@/lib/werwolf-kanal";

const SPEICHER = "werwolf-spiel", RAUM = "werwolf-raum";
const REIHE: Rolle[] = ["werwolf", "seher", "hexe", "jaeger", "buerger"];

function laden<T>(k: string, sonst: T): T {
  try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : sonst; } catch { return sonst; }
}
function speichern(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* privater Modus */ } }

/** Auswahl einer Person aus den Lebenden; `ohne` blendet z. B. den Seher selbst aus. */
function Wahl({ spiel, wert, setze, ohne = [], leer, stimmen }: { spiel: Spiel; wert: number | null; setze: (id: number | null) => void; ohne?: number[]; leer?: string; stimmen?: Map<number, number> }) {
  const zahl = (id: number) => stimmen?.get(id) ? <span className="breit float-right ml-2 text-lg tabular-nums" aria-label={`${stimmen.get(id)} Stimmen`}>{stimmen.get(id)}</span> : null;
  const top = stimmen?.size ? [...stimmen].sort((a, b) => b[1] - a[1]) : [];
  const gleich = top.length > 1 && top[0][1] === top[1][1];
  return (
    <div className="grid gap-2">
    {stimmen && (
      <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
        <span>Handy-Stimmen: {[...stimmen.values()].reduce((a, b) => a + b, 0)}{gleich && " · Gleichstand"}</span>
        {top[0] && !gleich && <button type="button" onClick={() => setze(top[0][0] || null)} className="font-semibold text-primary underline underline-offset-4">Mehrheit übernehmen</button>}
      </p>
    )}
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {spiel.spieler.filter((p) => p.lebt && !ohne.includes(p.id)).map((p) => (
        <button key={p.id} type="button" aria-pressed={wert === p.id} onClick={() => setze(wert === p.id ? null : p.id)}
          className={cn("kante kante-s min-h-12 px-3 py-2 text-left font-semibold", wert === p.id ? "brand text-white" : "bg-foreground/[.06] hover:bg-foreground/[.12]")}>
          {zahl(p.id)}{p.name}<span className="block text-xs font-normal opacity-75">{ROLLEN[p.rolle].name}{p.bm ? " · Bürgermeister" : ""}{p.uid ? " · Handy" : ""}</span>
        </button>
      ))}
      {leer && (
        <button type="button" aria-pressed={wert === null} onClick={() => setze(null)}
          className={cn("kante kante-s min-h-12 px-3 py-2 text-left font-semibold", wert === null ? "bg-foreground text-background" : "bg-foreground/[.06] hover:bg-foreground/[.12]")}>{zahl(0)}{leer}</button>
      )}
    </div>
    </div>
  );
}

/** Was die Spielleitung jetzt konkret tut, ohne nachzudenken. */
const Tun = ({ children }: { children: React.ReactNode }) => (
  <p className="flex gap-2 font-semibold"><span aria-hidden className="text-primary">→</span><span>{children}</span></p>
);
const TUN: Record<string, string> = {
  schlafen: "Warten, bis alle die Augen zu haben. Dann „Weiter“.",
  seher: "Tippe an, auf wen der Seher zeigt. Dann zeigst du ihm das Ergebnis.",
  werwolf: "Tippe an, auf wen die Werwölfe zeigen. Stimmen sie per Handy ab, „Mehrheit übernehmen“.",
  hexe: "Zeig der Hexe das Opfer. Nickt sie, Heiltrank anhaken. Zeigt sie auf jemanden, den beim Gifttrank antippen.",
  aufwachen: "„Morgen auflösen“ tippen und vorlesen, wer gestorben ist.",
};
const Vorlesen = ({ children }: { children: React.ReactNode }) => (
  <p className="kante border-l-4 border-primary bg-foreground/[.05] p-4 text-lg font-semibold"><span className="mb-1 block text-xs font-semibold text-primary">Vorlesen</span>{children}</p>
);

/** Spielleitung: hält den ganzen Spielstand (mit Rollen) im Gerät und schickt den öffentlichen Teil an den Beamer. */
export function WerwolfLeitung() {
  const [spiel, setSpiel] = useState<Spiel | null>(null);
  const [verlauf, setVerlauf] = useState<Spiel[]>([]);
  const [raum, setRaum] = useState<string | null>(null);
  const [namenText, setNamenText] = useState("");
  const [anzahl, setAnzahl] = useState<Record<Rolle, number> | null>(null);
  const [aufgedeckt, setAufgedeckt] = useState<Spieler | null>(null);
  const [gesehen, setGesehen] = useState<number[]>([]);
  const [wahl, setWahl] = useState<number | null>(null);
  const [meldung, setMeldung] = useState("");
  const [handys, setHandys] = useState<{ uid: string; name: string }[]>([]);
  const [stimmen, setStimmen] = useState<{ uid: string; ziel: number | null }[]>([]);
  const [raumOk, setRaumOk] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      const s = laden<Spiel>(SPEICHER, neuesSpiel());
      setSpiel({ ...neuesSpiel(), ...s });
      setNamenText(s.spieler.map((p) => p.name).join("\n"));
      let r = laden<string | null>(RAUM, null);
      if (!r) { r = String(Math.floor(1000 + Math.random() * 9000)); speichern(RAUM, r); }
      setRaum(r);
    }, 0);
    return () => clearTimeout(t);
  }, []);

  // Raum in der Datenbank belegen (für Handys); ist er von jemand anderem belegt, neue Nummer ziehen
  useEffect(() => {
    if (!raum || raumOk) return;
    let aus = false;
    db.rpc("werwolf_raum_anlegen", { raum }).then(({ data }) => {
      if (aus) return;
      const r = data as { ok: boolean; fehler?: string } | null;
      if (r?.ok) setRaumOk(true);
      else if (r?.fehler === "Raum belegt") { const n = String(Math.floor(1000 + Math.random() * 9000)); speichern(RAUM, n); setRaum(n); }
    });
    return () => { aus = true; };
  }, [raum, raumOk]);

  // Beigetretene Handys und Stimmen holen: regelmäßig und sobald ein Handy „ping“ sagt
  const [anfrage, setAnfrage] = useState(0);
  const [ping, setPing] = useState(0);
  const { verbunden, senden } = useWerwolfKanal(raum, (n) => { if (n.typ === "hallo") setAnfrage((a) => a + 1); if (n.typ === "ping") setPing((a) => a + 1); });
  useEffect(() => {
    if (!raum || !raumOk) return;
    let aus = false;
    const holen = () => db.rpc("werwolf_teilnehmer", { raum }).then(({ data }) => {
      const r = data as { ok: boolean; spieler?: { uid: string; name: string }[]; stimmen?: { uid: string; ziel: number | null }[] } | null;
      if (!aus && r?.ok) { setHandys(r.spieler ?? []); setStimmen(r.stimmen ?? []); }
    });
    holen();
    const t = setInterval(holen, 3000);
    return () => { aus = true; clearInterval(t); };
  }, [raum, raumOk, ping, spiel?.phase, spiel?.schritt, spiel?.bmGewaehlt, spiel?.abgestimmt]);

  // Stand an Beamer (Kanal) und Handys (Datenbank) geben
  const offeneAbstimmung = spiel ? abstimmung(spiel) : null;
  const zaehlbar = offeneAbstimmung ? stimmen : [];
  useEffect(() => { if (spiel) senden({ typ: "stand", daten: oeffentlich(spiel, zaehlbar, raum ?? undefined) }); }, [spiel, verbunden, anfrage, stimmen]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!spiel || !raum || !raumOk) return;
    const t = setTimeout(() => {
      void db.rpc("werwolf_sync", {
        raum, stand: oeffentlich(spiel, [], raum) as unknown as Json, abstimmung: (abstimmung(spiel) ?? null) as unknown as string,
        spieler: spiel.phase === "aufbau" ? [] : spiel.spieler.filter((p) => p.uid).map((p) => ({ uid: p.uid, id: p.id, rolle: p.rolle, lebt: p.lebt, bm: p.bm })),
      }).then(() => senden({ typ: "ping" }));
    }, 150);
    return () => clearTimeout(t);
  }, [spiel, raum, raumOk]); // eslint-disable-line react-hooks/exhaustive-deps

  const setze = useCallback((neu: Spiel) => {
    setSpiel((alt) => { if (alt) setVerlauf((v) => [...v.slice(-30), alt]); return neu; });
    speichern(SPEICHER, neu);
    setWahl(null);
  }, []);
  /** Kleine Änderung innerhalb eines Schritts (Auswahl), ohne Eintrag zum Rückgängigmachen. */
  const aendern = (neu: Spiel) => { setSpiel(neu); speichern(SPEICHER, neu); };
  const zurueck = () => {
    const alt = verlauf.at(-1);
    if (!alt) return;
    setVerlauf((v) => v.slice(0, -1)); setSpiel(alt); speichern(SPEICHER, alt); setWahl(null);
  };

  if (!spiel || !raum) return <p className="text-muted">Lädt …</p>;

  const manuell = [...new Set(namenText.split("\n").map((n) => n.trim()).filter(Boolean))]
    .filter((n) => !handys.some((h) => h.name.toLowerCase() === n.toLowerCase()));
  const leute = [...handys.map((h) => ({ name: h.name, uid: h.uid })), ...manuell.map((name) => ({ name }))];
  const namen = leute.map((l) => l.name);
  const rollen = anzahl ?? vorschlag(namen.length);
  const sonder = REIHE.filter((r) => r !== "buerger").reduce((a, r) => a + rollen[r], 0);
  const buerger = namen.length - sonder;
  const beamerLink = `${location.origin}${location.pathname}?beamer=${raum}`;
  const handyLink = `${location.origin}${location.pathname}?spielen=${raum}`;
  const zahl = offeneAbstimmung ? zaehlen(spiel, stimmen) : undefined;

  async function ausAnwesenheit() {
    const gt = anwesenheitsGt();
    if (!gt) return setMeldung("Kein aktuelles Treffen gefunden");
    const { data } = await db.rpc("anwesenheit_laden", { gt });
    const r = data as { ok: boolean; liste?: { name: string; tage: string[]; vielleicht?: string[] }[] } | null;
    const liste = (r?.liste ?? []).filter((p) => p.tage.length || p.vielleicht?.length).map((p) => p.name);
    if (!liste.length) return setMeldung("Auf der Anwesenheitsliste steht noch niemand");
    setNamenText(liste.join("\n")); setAnzahl(null); setMeldung("");
  }

  /* ---------- Kopf: Raum, Beamer, Rückgängig ---------- */
  const kopf = (
    <div className="kante mb-6 flex flex-wrap items-center justify-between gap-3 bg-card p-4">
      <div>
        <p className="text-sm text-muted">Raum für Beamer und Handys</p>
        <p className="breit text-3xl tabular-nums">{raum} <span className={cn("align-middle text-xs font-semibold", verbunden ? "text-green-600" : "text-muted")}>{verbunden ? "● verbunden" : "○ verbindet …"}</span></p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => window.open(beamerLink, "werwolf-beamer")}>Beamer-Fenster öffnen</Button>
        <Button variant="outline" size="sm" onClick={() => { void navigator.clipboard?.writeText(beamerLink); setMeldung("Beamer-Link kopiert"); }}>Beamer-Link kopieren</Button>
        <Button variant="outline" size="sm" onClick={() => { void navigator.clipboard?.writeText(handyLink); setMeldung("Mitspiel-Link kopiert, zum Beispiel für den Chat"); }}>Mitspiel-Link kopieren</Button>
        {spiel.phase !== "aufbau" && <Button variant="outline" size="sm" disabled={!verlauf.length} onClick={zurueck}>Rückgängig</Button>}
      </div>
    </div>
  );

  /* ---------- Aufbau ---------- */
  if (spiel.phase === "aufbau") {
    const zahl = (r: Rolle, d: number) => setAnzahl({ ...rollen, [r]: Math.max(r === "werwolf" ? 1 : 0, rollen[r] + d) });
    const ok = namen.length >= 4 && buerger >= 0 && rollen.werwolf >= 1;
    return (
      <div>
        {kopf}
        <div className="grid gap-6 md:grid-cols-2">
          <div className="kante bg-card p-5">
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="breit text-xl">Mitspieler <span className="text-muted tabular-nums">({namen.length})</span></h2>
              <button type="button" onClick={ausAnwesenheit} className="text-sm font-semibold text-primary underline underline-offset-4">Aus „Wer ist dabei“ übernehmen</button>
            </div>
            {handys.length > 0 && (
              <div className="mb-3">
                <p className="mb-1 text-sm font-semibold">Per Handy dabei ({handys.length})</p>
                <ul className="flex flex-wrap gap-1.5">
                  {handys.map((h) => (
                    <li key={h.uid} className="kante kante-s flex items-center gap-1 bg-foreground/[.07] py-1 pl-3 pr-1 text-sm font-semibold">
                      {h.name}
                      <button type="button" aria-label={`${h.name} entfernen`} className="px-1.5 text-muted hover:text-primary"
                        onClick={async () => { await db.rpc("werwolf_entfernen", { raum, uid: h.uid }); setHandys((l) => l.filter((x) => x.uid !== h.uid)); }}>×</button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="mb-1 text-sm text-muted">Handys treten über „Mitspielen“ mit Raum {raum} bei. Wer ohne Handy spielt, kommt hier dazu:</p>
            <textarea value={namenText} onChange={(e) => { setNamenText(e.target.value); setAnzahl(null); }} rows={8} placeholder={"Ein Name pro Zeile"} aria-label="Mitspieler, ein Name pro Zeile"
              className="w-full border-b-2 border-border bg-foreground/[.04] p-3 text-base outline-none focus:border-primary" />
          </div>
          <div className="kante bg-card p-5">
            <h2 className="breit mb-3 text-xl">Rollen</h2>
            <ul className="grid gap-2">
              {REIHE.map((r) => (
                <li key={r} className="flex items-center justify-between gap-3">
                  <span className="font-semibold">{ROLLEN[r].mehrzahl}</span>
                  {r === "buerger" ? <span className={cn("breit w-24 text-center text-xl tabular-nums", buerger < 0 && "text-primary")}>{buerger}</span> : (
                    <span className="flex items-center gap-2">
                      <Button type="button" variant="outline" size="sm" aria-label={`${ROLLEN[r].mehrzahl} weniger`} onClick={() => zahl(r, -1)}>−</Button>
                      <span className="breit w-8 text-center text-xl tabular-nums">{rollen[r]}</span>
                      <Button type="button" variant="outline" size="sm" aria-label={`${ROLLEN[r].mehrzahl} mehr`} onClick={() => zahl(r, 1)}>+</Button>
                    </span>
                  )}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-muted">Bürger füllen den Rest auf. Der Bürgermeister wird am ersten Tag gewählt.</p>
            <label className="mt-4 flex items-center gap-2 text-sm font-semibold">
              <input type="checkbox" checked={spiel.rolleZeigen} onChange={(e) => aendern({ ...spiel, rolleZeigen: e.target.checked })} className="size-4 accent-[#d40000]" />
              Rolle beim Tod am Beamer zeigen
            </label>
            {buerger < 0 && <p role="alert" className="mt-3 text-sm font-semibold text-primary">Mehr Sonderrollen als Mitspieler.</p>}
            {namen.length < 4 && <p className="mt-3 text-sm text-muted">Mindestens 4 Mitspieler.</p>}
            <Button className="mt-5 w-full" disabled={!ok} onClick={() => { setGesehen([]); setze(verteilen(leute, { ...rollen, buerger }, spiel.rolleZeigen)); }}>Rollen zufällig verteilen</Button>
          </div>
        </div>
        {meldung && <p role="status" className="mt-3 text-sm font-semibold text-primary">{meldung}</p>}
      </div>
    );
  }

  const lebend = spiel.spieler.filter((p) => p.lebt);
  const name = (id: number | null) => spiel.spieler.find((p) => p.id === id)?.name ?? "";
  const offen = spiel.offen[0];

  /* ---------- Übersicht rechts ---------- */
  const uebersicht = (
    <aside className="grid content-start gap-4">
      <details open className="kante bg-card p-4">
        <summary className="breit cursor-pointer text-lg">Rollen <span className="text-sm font-normal text-muted tabular-nums">({lebend.length} leben)</span></summary>
        <ul className="mt-3 grid gap-1 text-sm">
          {spiel.spieler.map((p) => (
            <li key={p.id} className={cn("flex justify-between gap-2", !p.lebt && "text-muted line-through")}>
              <span className="font-semibold">{p.bm && "★ "}{p.name}</span>
              <span className={p.rolle === "werwolf" ? "font-semibold text-primary" : ""}>{ROLLEN[p.rolle].name}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted">Hexe: Heiltrank {spiel.heiltrank ? "da" : "weg"}, Gifttrank {spiel.gifttrank ? "da" : "weg"}</p>
      </details>
      <details className="kante bg-card p-4">
        <summary className="breit cursor-pointer text-lg">Protokoll</summary>
        <ol className="mt-3 grid gap-1 text-sm">{spiel.protokoll.map((z, i) => <li key={i}>{z}</li>)}</ol>
      </details>
      <Bestaetigen titel="Spiel beenden" frage="Das laufende Spiel wird verworfen. Die Namen bleiben für ein neues Spiel." aktion="Beenden"
        onBestaetigt={() => { setVerlauf([]); setze({ ...neuesSpiel(), rolleZeigen: spiel.rolleZeigen, spieler: spiel.spieler }); }}
        ausloeser={(auf) => <Button variant="outline" onClick={auf}>Spiel beenden</Button>} />
    </aside>
  );

  /* ---------- Offene Pflichtaktion (Jäger, Nachfolger) ---------- */
  const pflicht = offen && (
    <div className="grid gap-3">
      <Vorlesen>{offen.art === "jaeger" ? `${name(offen.von)} war der Jäger und nimmt jemanden mit in den Tod.` : `${name(offen.von)} war Bürgermeister und bestimmt einen Nachfolger.`}</Vorlesen>
      <Tun>{offen.art === "jaeger" ? "Der Jäger zeigt auf jemanden: antippen und bestätigen." : "Der alte Bürgermeister zeigt auf jemanden: antippen und bestätigen."}</Tun>
      <Wahl spiel={spiel} wert={wahl} setze={setWahl} leer={offen.art === "jaeger" ? "Niemand" : "Kein Nachfolger"} />
      <Button onClick={() => setze(offenErledigen(spiel, wahl))}>{offen.art === "jaeger" ? (wahl ? `${name(wahl)} erschießen` : "Ohne Schuss weiter") : (wahl ? `${name(wahl)} wird Bürgermeister` : "Weiter")}</Button>
    </div>
  );

  let inhalt: React.ReactNode;
  if (spiel.phase === "verteilen") {
    inhalt = (
      <div className="grid gap-4">
        <h2 className="breit text-2xl">Rollen zeigen</h2>
        <p className="text-muted">Wer per Handy dabei ist, sieht seine Rolle dort. Für alle anderen: Gerät herumgeben, Name antippen, Rolle ansehen, wieder verdecken.</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {spiel.spieler.map((p) => (
            <button key={p.id} type="button" onClick={() => { setAufgedeckt(p); setGesehen((g) => [...new Set([...g, p.id])]); }}
              className={cn("kante kante-s min-h-14 px-3 py-2 text-left font-semibold", gesehen.includes(p.id) ? "bg-foreground/[.04] text-muted" : "bg-foreground/[.09] hover:bg-foreground/[.14]")}>
              {p.name}{p.uid ? <span className="block text-xs font-normal">sieht Rolle am Handy</span> : gesehen.includes(p.id) && <span className="block text-xs font-normal">gesehen</span>}
            </button>
          ))}
        </div>
        <Button onClick={() => setze(nachtBeginnen(spiel))}>Erste Nacht beginnen</Button>
      </div>
    );
  } else if (spiel.phase === "nacht") {
    const schritte = nachtSchritte(spiel);
    const seher = spiel.spieler.find((p) => p.rolle === "seher" && p.lebt);
    const woelfe = spiel.spieler.filter((p) => p.rolle === "werwolf" && p.lebt);
    let teil: React.ReactNode = null, kannWeiter = true;
    if (spiel.schritt === "seher") {
      const ziel = spiel.spieler.find((p) => p.id === spiel.seherZiel);
      teil = (
        <>
          <Wahl spiel={spiel} wert={spiel.seherZiel} setze={(id) => aendern(id ? seherSieht(spiel, id) : { ...spiel, seherZiel: null })} ohne={seher ? [seher.id] : []} />
          {ziel && (
            <div className={cn("kante p-5 text-white", ziel.rolle === "werwolf" ? "brand" : "bg-neutral-800")}>
              <p className="breit text-3xl">{ziel.rolle === "werwolf" ? "👍 Daumen hoch zeigen" : "👎 Daumen runter zeigen"}</p>
              <p className="mt-1 text-white/85">{ziel.name} ist {ziel.rolle === "werwolf" ? "ein Werwolf" : `kein Werwolf (${ROLLEN[ziel.rolle].name})`}.</p>
            </div>
          )}
        </>
      );
      kannWeiter = !!spiel.seherZiel;
    } else if (spiel.schritt === "werwolf") {
      teil = <><p className="text-sm text-muted">Werwölfe: {woelfe.map((w) => w.name).join(", ")}</p><Wahl spiel={spiel} wert={spiel.opfer} setze={(id) => aendern(id ? woelfeWaehlen(spiel, id) : { ...spiel, opfer: null })} stimmen={zahl} /></>;
      kannWeiter = !!spiel.opfer;
    } else if (spiel.schritt === "hexe") {
      teil = (
        <div className="grid gap-4">
          <p>Opfer der Werwölfe: <b>{name(spiel.opfer) || "niemand"}</b></p>
          {(spiel.heiltrank || spiel.geheilt) && spiel.opfer && (
            <label className="kante kante-s flex items-center gap-3 bg-foreground/[.06] p-3 font-semibold">
              <input type="checkbox" checked={spiel.geheilt} onChange={(e) => aendern(heilen(spiel, e.target.checked))} className="size-5 accent-[#d40000]" />
              Heiltrank: {name(spiel.opfer)} retten
            </label>
          )}
          {(spiel.gifttrank || spiel.giftZiel) ? (
            <div><p className="mb-2 font-semibold">Gifttrank auf:</p><Wahl spiel={spiel} wert={spiel.giftZiel} setze={(id) => aendern(vergiften(spiel, id))} leer="Nicht vergiften" /></div>
          ) : <p className="text-muted">Gifttrank schon benutzt.</p>}
        </div>
      );
    }
    inhalt = (
      <div className="grid gap-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="breit text-2xl">Nacht {spiel.runde}</h2>
          <ol className="flex gap-1" aria-label="Schritte der Nacht">
            {schritte.map((s) => <li key={s} className={cn("h-2 w-6", s === spiel.schritt ? "bg-primary" : schritte.indexOf(s) < schritte.indexOf(spiel.schritt) ? "bg-foreground/40" : "bg-foreground/10")} />)}
          </ol>
        </div>
        <Vorlesen>{ANSAGE[spiel.schritt]}</Vorlesen>
        <Tun>{TUN[spiel.schritt]}</Tun>
        {teil}
        <Button disabled={!kannWeiter} onClick={() => setze(weiter(spiel))}>{spiel.schritt === "aufwachen" ? "Morgen auflösen" : "Weiter"}</Button>
      </div>
    );
  } else if (spiel.phase === "morgen") {
    inhalt = (
      <div className="grid gap-4">
        <h2 className="breit text-2xl">Morgen {spiel.runde}</h2>
        <Vorlesen>{spiel.neueTote.length ? `Heute Nacht ${spiel.neueTote.length === 1 ? "ist" : "sind"} ${spiel.neueTote.map((id) => name(id)).join(" und ")} gestorben.` : "Heute Nacht ist niemand gestorben."}</Vorlesen>
        {pflicht || <Button onClick={() => setze(tagBeginnen(spiel))}>Tag beginnen</Button>}
      </div>
    );
  } else if (spiel.phase === "tag") {
    inhalt = (
      <div className="grid gap-4">
        <h2 className="breit text-2xl">Tag {spiel.runde}</h2>
        {!spiel.bmGewaehlt ? (
          <>
            <Vorlesen>Das Dorf wählt einen Bürgermeister. Seine Stimme zählt doppelt.</Vorlesen>
            <Tun>Per Handy abstimmen lassen oder auf Handzeichen zählen, dann die Person antippen.</Tun>
            <Wahl spiel={spiel} wert={wahl} setze={setWahl} stimmen={zahl} />
            <Button disabled={!wahl} onClick={() => wahl && setze(bmWaehlen(spiel, wahl))}>{wahl ? `${name(wahl)} wird Bürgermeister` : "Bürgermeister wählen"}</Button>
          </>
        ) : pflicht ? pflicht : !spiel.abgestimmt ? (
          <>
            <Vorlesen>Diskutiert, wer ein Werwolf ist, und stimmt ab. Bei Gleichstand entscheidet der Bürgermeister.</Vorlesen>
            <Tun>Die Person mit den meisten Stimmen antippen (Bürgermeister zählt doppelt), dann hinrichten.</Tun>
            <Wahl spiel={spiel} wert={wahl} setze={setWahl} leer="Niemand" stimmen={zahl} />
            <Button onClick={() => setze(hinrichten(spiel, wahl))}>{wahl ? `${name(wahl)} hinrichten` : "Niemanden hinrichten"}</Button>
          </>
        ) : (
          <>
            <Vorlesen>{spiel.neueTote.length ? `${spiel.neueTote.map((id) => name(id)).join(" und ")} ${spiel.neueTote.length === 1 ? "ist" : "sind"} tot.` : "Heute stirbt niemand."}</Vorlesen>
            <Button onClick={() => setze(nachtBeginnen(spiel))}>Nacht {spiel.runde + 1} beginnen</Button>
          </>
        )}
      </div>
    );
  } else {
    inhalt = (
      <div className="grid gap-4">
        <h2 className="breit text-3xl">{spiel.gewinner === "wolf" ? "Die Werwölfe gewinnen" : spiel.gewinner === "dorf" ? "Das Dorf gewinnt" : "Niemand überlebt"}</h2>
        <p className="text-muted">Der Beamer zeigt jetzt alle Rollen.</p>
        <Button onClick={() => { setVerlauf([]); setze({ ...neuesSpiel(), rolleZeigen: spiel.rolleZeigen, spieler: spiel.spieler }); }}>Neues Spiel mit denselben Leuten</Button>
      </div>
    );
  }

  return (
    <div>
      {kopf}
      {/* Beim Herumgeben zum Rollen-Zeigen keine Übersicht mit allen Rollen */}
      <div className={cn("grid gap-6", spiel.phase !== "verteilen" && "lg:grid-cols-[minmax(0,1fr)_320px]")}>
        <div className="kante bg-card p-5">{inhalt}</div>
        {spiel.phase !== "verteilen" && uebersicht}
      </div>
      {meldung && <p role="status" className="mt-3 text-sm font-semibold text-primary">{meldung}</p>}
      {aufgedeckt && (
        <div role="dialog" aria-modal aria-label={`Rolle von ${aufgedeckt.name}`} className="fixed inset-0 z-[80] grid place-items-center bg-black p-6 text-white" onClick={() => setAufgedeckt(null)}>
          <div className="kante brand w-full max-w-md p-8 text-center">
            <p className="text-white/80">{aufgedeckt.name}, du bist</p>
            <p className="breit mt-2 text-5xl">{ROLLEN[aufgedeckt.rolle].name}</p>
            <p className="mt-4 text-white/90">{ROLLEN[aufgedeckt.rolle].text}</p>
            {aufgedeckt.rolle === "werwolf" && spiel.spieler.filter((p) => p.rolle === "werwolf" && p.id !== aufgedeckt.id).length > 0 && (
              <p className="mt-3 font-semibold">Mit dir: {spiel.spieler.filter((p) => p.rolle === "werwolf" && p.id !== aufgedeckt.id).map((p) => p.name).join(", ")}</p>
            )}
            <button type="button" autoFocus className="kante kante-s mt-6 bg-white px-6 py-3 font-semibold text-black" onClick={() => setAufgedeckt(null)}>Verdecken</button>
          </div>
        </div>
      )}
    </div>
  );
}
