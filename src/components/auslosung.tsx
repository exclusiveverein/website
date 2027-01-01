"use client";
import { useEffect, useRef, useState } from "react";
import { AuslosungShow } from "@/components/auslosung-show";
import { ErgebnisDialog } from "@/components/ergebnis-dialog";
import { Rangliste } from "@/components/rangliste";
import { Turnierbaum } from "@/components/turnierbaum";
import { Verlauf } from "@/components/verlauf";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, inputClass } from "@/components/ui/input";
import { format, gruppenName, MIN_TEAMS, teamsAusToepfen, vorschauBaum } from "@/lib/format";
import type { Spiel, Team, Turnier } from "@/lib/supabase";
import { gruppenTabelle, SPIELNAME, spielFuerGt, type Spielart } from "@/lib/turnier";
import { gtListe, naechstesGt, TERMINE } from "@/lib/termine";
import { useKonto } from "@/lib/use-konto";
import { db } from "@/lib/supabase";
import { useTurniere } from "@/lib/use-turniere";
import { cn } from "@/lib/utils";

const zerlege = (s: string) => s.split(/[\n,;]+/).map((n) => n.trim()).filter(Boolean);
const dauer = (spiele: number, tische: number) => { const m = Math.ceil(spiele / tische) * 15; return `${m >= 60 ? `${Math.floor(m / 60)} h ` : ""}${m % 60 ? `${m % 60} min` : ""}`.trim(); };

/** Ein Turnier: Teams, Gruppen mit Tabellen, Turnierbaum und Verlauf. Ergebnisse kann jeder eintragen. */
export function TurnierAnsicht({ daten, t }: { daten: ReturnType<typeof useTurniere>; t: Turnier }) {
  const { teams, spiele, meldung, setMeldung, offen } = daten;
  const [spiel, setSpiel] = useState<Spiel | null>(null);
  const [show, setShow] = useState(false);
  const flunky = t.spiel === "flunkyball";
  const meine = teams.filter((x) => x.turnier_id === t.id);
  const partien = spiele.filter((s) => s.turnier_id === t.id);
  const name = (id: string | null) => teams.find((x) => x.id === id)?.name ?? id ?? "offen";
  const ergebnis = (s: Spiel) => s.becher_a === null ? null : flunky ? `${s.straf_a ?? 0} : ${s.straf_b ?? 0}` : `${s.becher_a} : ${s.becher_b}`;

  return (
    <>
      {meldung && !spiel && <p role="alert" className="kante kante-s brand mb-4 p-3 font-semibold text-white">{meldung}</p>}
      <div id="turnier">
        <Card title="Teams">
          <button type="button" onClick={() => setShow(true)} className="mb-2 text-sm font-semibold text-primary underline underline-offset-4">Auslosung nochmal ansehen</button>
          <Teamnamen teams={meine} gesperrt={t.status === "fertig"} umbenennen={(id, n) => offen("team_name", { team_id: id, name: n })} />
        </Card>
        {t.status === "gruppen" && (
          <>
            <div className="grid gap-x-3 [grid-template-columns:repeat(auto-fit,minmax(min(320px,100%),1fr))]">
              {[...new Set(meine.flatMap((m) => (m.gruppe ? [m.gruppe] : [])))].sort().map((g) => (
                <Card key={g} title={gruppenName(g)}>
                  <Rangliste zeilen={gruppenTabelle(meine.filter((m) => m.gruppe === g), partien)} weiter={t.weiter ?? 0} flunky={flunky} />
                  {flunky && <p className="mt-1 text-xs text-muted">Bei den Spielen stehen die Strafbiere. Fett ist der Sieger.</p>}
                  <ul className="mt-3">
                    {partien.filter((s) => s.phase === "gruppe" && s.gruppe === g).sort((a, b) => a.reihenfolge - b.reihenfolge).map((s) => (
                      <li key={s.id}>
                        <button type="button" onClick={() => { setMeldung(""); setSpiel(s); }} className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-2 border-t border-border py-2 text-left text-sm">
                          <span className={cn(s.becher_a !== null && s.becher_a > s.becher_b! && "font-bold")}>{name(s.team_a)}</span>
                          <span className="text-center tabular-nums">{ergebnis(s) ?? (s.tisch ? <span className="text-primary">{flunky ? "Feld" : "Tisch"} {s.tisch}</span> : "–")}</span>
                          <span className={cn("text-right", s.becher_b !== null && s.becher_b > s.becher_a! && "font-bold")}>{name(s.team_b)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </Card>
              ))}
            </div>
            <Card title="Turnierbaum (startet nach der Gruppenphase)">
              <p className="mb-2 text-sm text-muted">Markierte Plätze kommen weiter. Sobald das letzte Gruppenspiel eingetragen ist, entsteht der Baum automatisch.</p>
              <Turnierbaum spiele={vorschauBaum({ ...format(meine.length), gruppen: new Set(meine.map((m) => m.gruppe).filter(Boolean)).size, weiter: t.weiter ?? format(meine.length).weiter }) as Spiel[]} name={(id) => id ?? "offen"} />
            </Card>
          </>
        )}
        {(t.status === "ko" || t.status === "fertig") && (
          <Card title="Turnierbaum"><Turnierbaum spiele={partien} name={name} flunky={flunky} waehle={(g) => { setMeldung(""); setSpiel(g); }} /></Card>
        )}
        <Verlauf turnierId={t.id} />
      </div>
      {spiel && <ErgebnisDialog spiel={spiel} name={name} meldung={meldung} flunky={flunky} schliessen={() => setSpiel(null)}
        speichern={async (a, b, straf) => { if (await offen("ergebnis", { spiel_id: spiel.id, a, b, ...straf })) setSpiel(null); }} />}
      {show && <AuslosungShow titel={t.name} teams={meine} fertig={() => setShow(false)} />}
    </>
  );
}

const mischen = <T,>(l: T[]) => l.map((x) => [Math.random(), x] as const).sort((x, y) => x[0] - y[0]).map(([, x]) => x);

/** Alle Namen zufällig und gleichmäßig auf beide Töpfe verteilen. */
function aufTeilen(alle: string[]) {
  const m = mischen(alle);
  const haelfte = Math.ceil(m.length / 2);
  return { a: m.slice(0, haelfte), b: m.slice(haelfte) };
}

/** Neues Turnier für ein GT auslosen, mit zwei Töpfen oder ohne (alle in einer Liste). Silvester ist Beerpong, sonst Flunkyball. */
export function NeuesTurnier({ daten, neu }: { daten: ReturnType<typeof useTurniere>; neu: (id: string) => void }) {
  const { turniere, offen, meldung } = daten;
  const gts = gtListe();
  const [gt, setGt] = useState(naechstesGt() ?? gts[0]?.gt ?? "");
  const [art, setArt] = useState<Spielart>(spielFuerGt(naechstesGt() ?? gts[0]?.gt ?? "2026-3"));
  const [topf1, setTopf1] = useState("");
  const [topf2, setTopf2] = useState("");
  // Ohne Töpfe: alle Namen stehen in Topf 1, Topf 2 bleibt leer
  const [ohne, setOhne] = useState(false);
  const [show, setShow] = useState<{ id: string; teams: Team[] } | null>(null);
  const [entwurf, setEntwurf] = useState<"laedt" | "bereit" | "speichert" | "gespeichert">("laedt");
  const geladenFuer = useRef("");
  const gespeichert = useRef("");

  // Vorab gefüllte Töpfe je Treffen und Spiel laden …
  useEffect(() => {
    let aus = false;
    const schluessel = `${gt}|${art}`;
    const t = setTimeout(async () => {
      setEntwurf("laedt");
      const { data } = await db.from("topf_entwurf").select("topf1, topf2").eq("gt", gt).eq("spiel", art).maybeSingle();
      if (aus) return;
      setTopf1((data?.topf1 ?? []).join("\n")); setTopf2((data?.topf2 ?? []).join("\n"));
      if (data?.topf1?.length) setOhne(!data.topf2?.length);
      gespeichert.current = JSON.stringify([data?.topf1 ?? [], data?.topf2 ?? []]);
      geladenFuer.current = schluessel; setEntwurf("bereit");
    }, 0);
    return () => { aus = true; clearTimeout(t); };
  }, [gt, art]);

  // … und Änderungen kurz danach für alle speichern
  useEffect(() => {
    if (geladenFuer.current !== `${gt}|${art}` || entwurf === "laedt") return;
    const stand = JSON.stringify([zerlege(topf1), zerlege(topf2)]);
    if (stand === gespeichert.current) return;
    const t = setTimeout(async () => {
      setEntwurf("speichert");
      await db.rpc("topf_entwurf_speichern", { gt, spiel: art, topf1: zerlege(topf1), topf2: zerlege(topf2), getrennt: [] });
      gespeichert.current = stand;
      setEntwurf("gespeichert");
    }, 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topf1, topf2]);
  const [tische, setTische] = useState(2);
  const [gruppenWahl, setGruppenWahl] = useState<0 | 1 | 2>(0); // 0 = nach Teamzahl
  const [laeuft, setLaeuft] = useState(false);
  const [sicher, setSicher] = useState(false);

  const t1 = zerlege(topf1), t2 = zerlege(topf2);
  const personen = t1.length + t2.length;

  /** Zwischen „Mit Töpfen“ und „Ohne Töpfe“ wechseln. Alle Namen landen erst einmal in einer Liste. */
  function modus(neu: boolean) {
    if (neu === ohne) return;
    setTopf1([...new Set([...t1, ...t2])].join("\n")); setTopf2(""); setOhne(neu); setSicher(false);
  }

  // Abgleich mit der Anwesenheitsliste (nur für angemeldete Mitglieder lesbar): Turniertag ist der zweite Tag des Treffens
  const { aktiv } = useKonto();
  const termin = TERMINE.find((x) => x.gt === gt);
  const turniertag = termin ? new Date(termin.start.getFullYear(), termin.start.getMonth(), termin.start.getDate() + 1) : null;
  const tagIso = turniertag ? `${turniertag.getFullYear()}-${String(turniertag.getMonth() + 1).padStart(2, "0")}-${String(turniertag.getDate()).padStart(2, "0")}` : "";
  const [dabei, setDabei] = useState<string[] | null>(null);
  const [vielleicht, setVielleicht] = useState<string[]>([]);
  useEffect(() => {
    if (!aktiv || !tagIso) { const t = setTimeout(() => setDabei(null), 0); return () => clearTimeout(t); }
    let aus = false;
    db.rpc("anwesenheit_laden", { gt }).then(({ data }) => {
      const r = data as { ok: boolean; liste?: { name: string; tage: string[]; vielleicht?: string[] }[] } | null;
      if (aus) return;
      setDabei(r?.ok ? (r.liste ?? []).filter((p) => p.tage.includes(tagIso)).map((p) => p.name) : null);
      setVielleicht(r?.ok ? (r.liste ?? []).filter((p) => p.vielleicht?.includes(tagIso)).map((p) => p.name.toLowerCase()) : []);
    });
    return () => { aus = true; };
  }, [aktiv, gt, tagIso]);
  const imTopf = new Set([...t1, ...t2].map((n) => n.toLowerCase()));
  const fehlen = (dabei ?? []).filter((n) => !imTopf.has(n.toLowerCase()));
  const zuviel = dabei ? [...t1, ...t2].filter((n) => !dabei.some((d) => d.toLowerCase() === n.toLowerCase()) && !vielleicht.includes(n.toLowerCase())) : [];
  function fehlendeRein() {
    const a = [...t1], b = [...t2];
    for (const n of fehlen) (!ohne && b.length < a.length ? b : a).push(n);
    setTopf1(a.join("\n")); setTopf2(b.join("\n")); setSicher(false);
  }
  const anzahl = ohne ? Math.ceil(personen / 2) : teamsAusToepfen(t1.length, t2.length);
  const f = format(anzahl, gruppenWahl || undefined);
  const standard = format(anzahl);
  const gueltig = (ohne || (t1.length > 0 && t2.length > 0)) && personen >= 4 && personen <= 32;
  const liste = ohne ? "Liste" : "Töpfe";
  const info = gts.find((g) => g.gt === gt);
  const titel = `${SPIELNAME[art]} ${info?.titel ?? ""}`.trim();
  const vorhanden = turniere.find((x) => x.gt === gt && x.spiel === art && x.status !== "fertig");
  const feld = art === "flunkyball" ? "Feld" : "Tisch";

  function verteilen() {
    const r = aufTeilen([...new Set([...t1, ...t2])]);
    setTopf1(r.a.join("\n")); setTopf2(r.b.join("\n")); setSicher(false);
  }

  async function losen() {
    if (vorhanden && !sicher) { setSicher(true); return; }
    setSicher(false); setLaeuft(true);
    // Ohne Töpfe: zufällig halbieren, die Datenbank lost dann über Kreuz. Jede Paarung ist so gleich wahrscheinlich.
    const alle = mischen([...t1, ...t2]), h = Math.ceil(alle.length / 2);
    const [p1, p2] = ohne ? [alle.slice(0, h), alle.slice(h)] : [t1, t2];
    const a = await offen("losen_toepfe", { name: titel, tische, topf1: p1, topf2: p2, spiel: art, gt, ...(gruppenWahl ? { gruppen: gruppenWahl } : {}) });
    setLaeuft(false);
    if (a?.id) {
      await db.rpc("topf_entwurf_speichern", { gt, spiel: art, topf1: [], topf2: [], getrennt: [] });
      geladenFuer.current = ""; setTopf1(""); setTopf2("");
      const { data } = await db.from("teams").select("*").eq("turnier_id", a.id);
      if (data?.length) setShow({ id: a.id, teams: data }); else neu(a.id);
    }
  }

  return (
    <Card id="auslosen" title="Neues Turnier auslosen">
      {show && <AuslosungShow titel={titel} teams={show.teams} toepfe={!ohne} fertig={() => { const id = show.id; setShow(null); neu(id); }} />}
      {meldung && <p role="alert" className="kante kante-s brand mb-3 p-3 font-semibold text-white">{meldung}</p>}
      <div role="radiogroup" aria-label="Art der Auslosung" className="mb-2 flex flex-wrap items-center gap-1.5">
        {([[false, "Mit zwei Töpfen"], [true, "Ohne Töpfe"]] as const).map(([w, k]) => (
          <button key={k} type="button" role="radio" aria-checked={ohne === w} onClick={() => modus(w)}
            className={cn("kante kante-s px-3 py-1.5 text-sm font-semibold", ohne === w ? "bg-foreground text-background" : "bg-foreground/[.06] hover:bg-foreground/[.12]")}>{k}</button>
        ))}
      </div>
      <p className="mb-3 text-muted">{ohne
        ? "Alle kommen in einen Topf, je zwei werden zufällig zu einem Team gelost. Bei ungerader Zahl spielt eine Person allein."
        : "Je eine Person aus Topf 1 und Topf 2 bilden ein Team. Bleiben in einem Topf Personen übrig, werden sie untereinander gelost."}</p>
      <div className="mb-3 grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 font-semibold">Treffen
          <select value={gt} onChange={(e) => { setGt(e.target.value); setArt(spielFuerGt(e.target.value)); setSicher(false); }} className={cn(inputClass, "font-normal")}>
            {gts.map((g) => <option key={g.gt} value={g.gt}>{g.titel} · {g.ort}</option>)}
          </select>
        </label>
        <label className="grid gap-1 font-semibold">Spiel
          <select value={art} onChange={(e) => { setArt(e.target.value as Spielart); setSicher(false); }} className={cn(inputClass, "font-normal")}>
            <option value="flunkyball">Flunkyball</option><option value="beerpong">Beerpong</option>
          </select>
        </label>
      </div>
      <p className="mb-3 flex flex-wrap justify-between gap-2 text-sm"><span>Turnier: <b>{titel}</b></span>
        <span className="text-muted" aria-live="polite">{entwurf === "laedt" ? `Lädt ${liste} …` : entwurf === "speichert" ? "Speichert …" : entwurf === "gespeichert" ? `${liste} gespeichert, alle sehen sie` : `${liste} ${ohne ? "wird" : "werden"} für alle gespeichert`}</span></p>
      <div className={cn("grid gap-3", !ohne && "sm:grid-cols-2")}>
        {(ohne ? [["Alle, die mitspielen", topf1, setTopf1, t1.length]] as const : [["Topf 1", topf1, setTopf1, t1.length], ["Topf 2", topf2, setTopf2, t2.length]] as const).map(([k, wert, setzen, n]) => (
          <label key={k} className="grid gap-1 font-semibold">
            <span className="flex justify-between">{k}<span className="font-normal text-muted">{n} Personen</span></span>
            <textarea value={wert} onChange={(e) => { setzen(e.target.value); setSicher(false); }} placeholder="Ein Name pro Zeile" className={cn("border-b-2 border-border bg-foreground/[.04] p-3 font-normal outline-none focus:border-primary", ohne ? "min-h-64" : "min-h-40")} />
          </label>
        ))}
      </div>
      {!ohne && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button variant="outline" type="button" disabled={personen < 2} onClick={verteilen}>Zufällig auf Töpfe verteilen</Button>
        </div>
      )}
      <div className={cn("kante kante-s mt-3 p-3 text-sm", dabei && (fehlen.length || zuviel.length) ? "border-l-4 border-primary bg-primary/[.06]" : "bg-foreground/[.04]")} aria-live="polite">
        {!aktiv ? <span className="text-muted">Angemeldet gleicht die Seite die {liste} mit der Anwesenheitsliste ab.</span>
          : dabei === null ? <span className="text-muted">Anwesenheitsliste wird geladen …</span>
          : !dabei.length ? <span className="text-muted">Auf der Anwesenheitsliste steht für {turniertag?.toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit" })} noch niemand.</span>
          : !fehlen.length && !zuviel.length ? <span><b>Alles vollständig:</b> Alle {dabei.length} von der Anwesenheitsliste ({turniertag?.toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit" })}) sind {ohne ? "in der Liste" : "in den Töpfen"}.</span>
          : (
            <div className="grid gap-2">
              <b>Abgleich mit der Anwesenheitsliste ({turniertag?.toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit" })}, {dabei.length} da)</b>
              {fehlen.length > 0 && (
                <span className="flex flex-wrap items-center gap-2">Fehlen {ohne ? "in der Liste" : "in den Töpfen"}: <b>{fehlen.join(", ")}</b>
                  <Button size="sm" type="button" onClick={fehlendeRein}>Hinzufügen</Button></span>
              )}
              {zuviel.length > 0 && <span>{ohne ? "Eingetragen" : "Im Topf"}, aber an dem Tag nicht auf der Anwesenheitsliste: <b>{zuviel.join(", ")}</b></span>}
            </div>
          )}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <select aria-label={`${feld}e`} value={tische} onChange={(e) => setTische(Number(e.target.value))} className={inputClass}>{[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n} {feld}{n > 1 ? (art === "flunkyball" ? "er" : "e") : ""}</option>)}</select>
        <select aria-label="Gruppen" value={gruppenWahl} onChange={(e) => { setGruppenWahl(Number(e.target.value) as 0 | 1 | 2); setSicher(false); }} className={inputClass}>
          <option value={0}>Gruppen: automatisch{standard.gruppen ? ` (${standard.gruppen})` : ""}</option>
          <option value={1} disabled={anzahl > 0 && anzahl < MIN_TEAMS[1]}>1 Gruppe</option>
          <option value={2} disabled={anzahl > 0 && anzahl < MIN_TEAMS[2]}>2 Gruppen</option>
        </select>
        <Button disabled={laeuft || !gueltig} onClick={losen}>{laeuft ? "Lost …" : sicher ? "Wirklich neu auslosen?" : `${anzahl || 0} Teams auslosen`}</Button>
        {sicher && <Button variant="outline" onClick={() => setSicher(false)}>Abbrechen</Button>}
      </div>
      {sicher && <p className="mt-2 text-sm text-muted">„{vorhanden?.name}“ läuft schon für dieses Treffen. Ein neues Turnier ersetzt es nicht, das alte bleibt gespeichert.</p>}
      {personen > 0 && (
        <p className="mt-3 kante kante-s bg-foreground/[.05] p-3 text-sm">
          {!gueltig ? (personen > 32 ? "Höchstens 32 Personen." : ohne ? "Mindestens 4 Personen." : "Mindestens 4 Personen, in beiden Töpfen jemand.")
            : <>
                <b>{anzahl} Teams</b>{ohne ? personen % 2 === 1 && " (eine Person spielt allein)" : t1.length !== t2.length && ` (${Math.abs(t1.length - t2.length)} ${Math.abs(t1.length - t2.length) === 1 ? "Person" : "Personen"} ohne Partner aus dem anderen Topf${(Math.abs(t1.length - t2.length)) % 2 ? ", eine spielt allein" : ""})`} ·{" "}
                {f.gruppen ? `${f.gruppen} ${f.gruppen === 1 ? "Gruppe" : "Gruppen"} (${f.groessen.join(" + ")}), ${f.gruppenspiele} Gruppenspiele, dann ${f.koSpiele} K.-o.-Spiele` : "direkt ein Finale"}
                {" "}· ca. {dauer(f.gruppenspiele + f.koSpiele, tische)} bei {tische} {feld}{tische > 1 ? (art === "flunkyball" ? "ern" : "en") : ""}
              </>}
        </p>
      )}
    </Card>
  );
}

function Teamnamen({ teams, gesperrt, umbenennen }: { teams: Team[]; gesperrt: boolean; umbenennen: (id: string, name: string) => Promise<unknown> }) {
  const [entwurf, setEntwurf] = useState<Record<string, string>>({});
  return (
    <div>
      {!gesperrt && <p className="mb-1 text-sm text-muted">Gebt euch einen Namen.</p>}
      <ul className="grid gap-x-4 sm:grid-cols-2">
        {teams.map((m) => {
          const wert = entwurf[m.id] ?? m.name;
          const geaendert = wert.trim() !== m.name && wert.trim() !== "";
          return (
            <li key={m.id} className="border-t border-border py-2">
              <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (!geaendert) return; await umbenennen(m.id, wert.trim()); setEntwurf((d) => { const n = { ...d }; delete n[m.id]; return n; }); }}>
                <Input aria-label={`Teamname für ${[m.spieler1, m.spieler2].filter(Boolean).join(" und ")}`} value={wert} maxLength={40} disabled={gesperrt} onChange={(e) => setEntwurf((d) => ({ ...d, [m.id]: e.target.value }))} className="flex-1" />
                {geaendert && <Button size="sm" className="h-10">Speichern</Button>}
              </form>
              <small className="text-muted">{[m.spieler1, m.spieler2].filter(Boolean).join(" & ")}{m.gruppe ? ` · ${gruppenName(m.gruppe)}` : ""}</small>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
