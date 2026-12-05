"use client";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, inputClass } from "@/components/ui/input";
import { db, type Antwort, type Spiel, type Team, type Turnier } from "@/lib/supabase";
import { bestenliste, gruppenTabelle, rundenName, type Zeile } from "@/lib/turnier";

const TABS = { plan: "Spielplan", gruppen: "Gruppen", ko: "Finale", ewig: "Bestenliste", beamer: "Beamer", leitung: "Leitung" } as const;
type Tab = keyof typeof TABS;
const STATUS: Record<string, string> = { anmeldung: "Anmeldung", gruppen: "Gruppenphase", ko: "Finalrunde", fertig: "Beendet" };
const raster = "grid gap-x-3 [grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr))]";

async function alle<T extends "turniere" | "teams" | "spiele">(tabelle: T) {
  const out = [];
  for (let i = 0; ; i += 1000) {
    const { data, error } = await db.from(tabelle).select("*").order("id").range(i, i + 999);
    if (error) throw error;
    out.push(...data);
    if (data.length < 1000) return out;
  }
}

export function Turnierseite() {
  const [turniere, setTurniere] = useState<Turnier[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [spiele, setSpiele] = useState<Spiel[]>([]);
  const [wahl, setWahl] = useState("");
  const [tab, setTab] = useState<Tab>("plan");
  const [pin, setPin] = useState("");
  const [meldung, setMeldung] = useState("");
  const [offen, setOffen] = useState<Spiel | null>(null);

  const laden = useCallback(async () => {
    try {
      const [a, b, c] = await Promise.all([alle("turniere"), alle("teams"), alle("spiele")]);
      setTurniere((a as Turnier[]).sort((x, y) => y.created_at.localeCompare(x.created_at)));
      setTeams(b as Team[]);
      setSpiele(c as Spiel[]);
    } catch {
      setMeldung("Keine Verbindung zur Datenbank");
    }
  }, []);

  useEffect(() => {
    const start = setTimeout(() => {
      if (location.hash === "#beamer") setTab("beamer");
      laden();
    }, 0);
    let warte: ReturnType<typeof setTimeout>;
    const kanal = db.channel("turnier").on("postgres_changes", { event: "*", schema: "public" }, () => {
      clearTimeout(warte);
      warte = setTimeout(laden, 300);
    }).subscribe();
    const takt = setInterval(laden, 20000);
    return () => { clearTimeout(start); clearTimeout(warte); clearInterval(takt); db.removeChannel(kanal); };
  }, [laden]);

  async function aktion(was: string, d: Record<string, string | number> = {}, code = pin) {
    const { data, error } = await db.rpc("aktion", { pin: code, was, d });
    const a = data as Antwort | null;
    if (error || !a?.ok) { setMeldung(a?.fehler ?? "Verbindungsfehler"); return null; }
    setMeldung("");
    await laden();
    return a;
  }

  const t = turniere.find((x) => x.id === wahl) ?? turniere[0];
  const meine = teams.filter((x) => x.turnier_id === t?.id);
  const partien = spiele.filter((x) => x.turnier_id === t?.id);
  const ko = partien.filter((g) => g.phase === "ko");
  const name = (id: string | null) => teams.find((x) => x.id === id)?.name ?? "offen";
  const beamer = tab === "beamer";

  function waehle(k: Tab) {
    setTab(k);
    history.replaceState(null, "", k === "beamer" ? "#beamer" : location.pathname);
  }

  const partie = (g: Spiel) => {
    const fertig = g.becher_a !== null;
    const spielbar = g.team_a && g.team_b && (g.phase === "ko" || t?.status === "gruppen");
    const seiten = [[g.team_a, g.becher_a, g.becher_b], [g.team_b, g.becher_b, g.becher_a]] as const;
    return (
      <div key={g.id} className="grid grid-cols-[1fr_auto] gap-x-3 border-b border-border py-2">
        <div className="col-span-2 text-xs font-semibold text-primary">
          {g.phase === "ko" ? rundenName(g, ko) : `Gruppe ${"ABCD"[(g.gruppe ?? 1) - 1]} · Runde ${g.runde}`}
          {!fertig && g.tisch ? ` · Tisch ${g.tisch}` : ""}
        </div>
        {seiten.map(([id, eigen, fremd], i) => (
          <div key={i} className="contents">
            <span className={fertig && eigen! > fremd! ? "font-bold" : ""}>{name(id)}</span><b>{eigen ?? "–"}</b>
          </div>
        ))}
        {spielbar && !beamer && (
          <Button variant="outline" size="sm" className="col-span-2 mt-1 justify-self-start" onClick={() => (pin ? setOffen(g) : (waehle("leitung"), setMeldung("Bitte zuerst mit PIN anmelden")))}>
            {fertig ? "Korrigieren" : "Ergebnis eintragen"}
          </Button>
        )}
      </div>
    );
  };

  const liste = (titel: string, g: Spiel[]) => <Card title={titel}>{g.length ? g.map(partie) : <p className="text-muted">Noch nichts da.</p>}</Card>;

  function plan() {
    if (!t) return null;
    if (t.status === "anmeldung") return <Card title="Anmeldung läuft">{meine.length} Teams angemeldet</Card>;
    const offene = partien.filter((g) => g.becher_a === null).sort((a, b) => a.reihenfolge - b.reihenfolge);
    const naechste = offene.filter((g) => !g.tisch);
    const finale = [...ko].sort((a, b) => b.runde - a.runde || b.position - a.position)[0];
    return (
      <>
        {t.status === "fertig" && finale && <Card title="🏆 Turniersieger"><p className="text-2xl font-bold">{name(finale.becher_a! > finale.becher_b! ? finale.team_a : finale.team_b)}</p></Card>}
        <div className={raster}>
          {t.status !== "fertig" && liste("Jetzt an den Tischen", offene.filter((g) => g.tisch).sort((a, b) => a.tisch! - b.tisch!))}
          {t.status !== "fertig" && liste("Als Nächstes", beamer ? naechste.slice(0, 5) : naechste)}
          {!beamer && liste("Gespielt", partien.filter((g) => g.becher_a !== null).sort((a, b) => b.reihenfolge - a.reihenfolge))}
        </div>
      </>
    );
  }

  function gruppen() {
    const nummern = [...new Set(meine.flatMap((m) => (m.gruppe ? [m.gruppe] : [])))].sort();
    if (!nummern.length) return <Card title="Gruppen">Noch nicht ausgelost.</Card>;
    return <div className={raster}>{nummern.map((n) => <Card key={n} title={`Gruppe ${"ABCD"[n - 1]}`}><Rangliste zeilen={gruppenTabelle(meine.filter((m) => m.gruppe === n), partien)} /></Card>)}</div>;
  }

  function finalrunde() {
    if (!ko.length) return <Card title="Finalrunde">Startet nach der Gruppenphase.</Card>;
    return <div className={raster}>{[...new Set(ko.map((g) => g.runde))].sort().map((r) => <div key={r}>{liste(`Runde ${r}`, ko.filter((g) => g.runde === r).sort((a, b) => (a.position || 99) - (b.position || 99)))}</div>)}</div>;
  }

  async function absenden(e: React.FormEvent<HTMLFormElement>, was: string) {
    e.preventDefault();
    const form = e.currentTarget;
    const d = Object.fromEntries(new FormData(form)) as Record<string, string>;
    const a = await aktion(was, { ...d, turnier_id: t?.id ?? "" });
    if (a) { form.reset(); if (a.id) setWahl(a.id); }
  }

  function leitung() {
    if (!pin) {
      return (
        <Card title="Turnierleitung">
          <form className="flex flex-wrap gap-2" onSubmit={async (e) => { e.preventDefault(); const code = String(new FormData(e.currentTarget).get("pin")).trim(); if (await aktion("pruefen", {}, code)) setPin(code); }}>
            <Input name="pin" type="password" inputMode="numeric" placeholder="PIN" required /><Button>Anmelden</Button>
          </form>
        </Card>
      );
    }
    const gr = Math.max(0, ...meine.map((m) => m.gruppe ?? 0));
    const kleinste = Math.min(...Array.from({ length: gr }, (_, i) => meine.filter((m) => m.gruppe === i + 1).length));
    const weiter = (gr === 1 ? [2, 4] : gr === 2 ? [1, 2, 4] : [1, 2]).filter((n) => n <= kleinste);
    const zeile = "flex flex-wrap gap-2";
    return (
      <>
        <Card title="Neues Turnier">
          <form className={zeile} onSubmit={(e) => absenden(e, "turnier_neu")}>
            <Input name="name" placeholder="z. B. Silvester 2026/27" required maxLength={60} />
            <select name="tische" aria-label="Tische" defaultValue="2" className={inputClass}>{[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n} Tisch{n > 1 ? "e" : ""}</option>)}</select>
            <Button>Anlegen</Button>
          </form>
        </Card>
        {t?.status === "anmeldung" && (
          <>
            <Card title={`Teams (${meine.length})`}>
              <form className={zeile} onSubmit={(e) => absenden(e, "team_neu")}>
                <Input name="name" placeholder="Teamname" required maxLength={40} /><Input name="spieler1" placeholder="Spieler 1" required maxLength={30} /><Input name="spieler2" placeholder="Spieler 2" required maxLength={30} /><Button>Hinzufügen</Button>
              </form>
              {meine.map((m) => <div key={m.id} className="flex items-center justify-between gap-2 border-b border-border py-2"><span>{m.name} <small className="text-muted">{m.spieler1} &amp; {m.spieler2}</small></span><Button variant="outline" size="sm" onClick={() => aktion("team_loeschen", { team_id: m.id })}>Entfernen</Button></div>)}
            </Card>
            <Card title="Auslosen">
              <form className={zeile} onSubmit={(e) => absenden(e, "start_gruppen")}>
                <select name="gruppen" aria-label="Gruppen" defaultValue="2" className={inputClass}><option value="1">1 Gruppe (ab 3 Teams)</option><option value="2">2 Gruppen (ab 4)</option><option value="4">4 Gruppen (ab 8)</option></select>
                <Button>Gruppen auslosen &amp; starten</Button>
              </form>
            </Card>
          </>
        )}
        {t?.status === "gruppen" && (
          <Card title="Finalrunde starten">
            <form className={zeile} onSubmit={(e) => absenden(e, "start_ko")}>
              <select name="weiter" aria-label="Weiterkommende" className={inputClass}>{weiter.map((n) => <option key={n} value={n}>{n} pro Gruppe weiter</option>)}</select><Button>Starten</Button>
            </form>
          </Card>
        )}
        <Card title="Verwaltung">
          <div className={zeile}>
            {t && <Button variant="outline" onClick={() => confirm(`„${t.name}“ mit allen Ergebnissen endgültig löschen?`) && aktion("turnier_loeschen", { turnier_id: t.id })}>Dieses Turnier löschen</Button>}
            <Button variant="outline" onClick={() => setPin("")}>Abmelden</Button>
          </div>
        </Card>
      </>
    );
  }

  const ohneTest = new Set(turniere.filter((x) => !x.name.startsWith("TEST")).map((x) => x.id));

  return (
    <div className={beamer ? "fixed inset-0 z-10 overflow-auto bg-background p-4 text-2xl" : ""}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-xl font-bold">Bier-Pong{t ? ` · ${t.name} · ${STATUS[t.status]}` : ""}</h1>
        {beamer ? <Button size="sm" onClick={() => waehle("plan")}>Beamer beenden</Button> : (
          <>
            {(Object.keys(TABS) as Tab[]).map((k) => <Button key={k} size="sm" variant={tab === k ? "default" : "outline"} onClick={() => waehle(k)}>{TABS[k]}</Button>)}
            {turniere.length > 1 && <select aria-label="Turnier" className={inputClass} value={t?.id} onChange={(e) => setWahl(e.target.value)}>{turniere.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}
          </>
        )}
      </div>
      {meldung && <p role="alert" className="brand mb-3 rounded-md p-3 text-white">{meldung}</p>}
      {tab === "leitung" ? leitung()
        : tab === "ewig" ? <Card title="Ewige Bestenliste"><Rangliste zeilen={bestenliste(teams, spiele.filter((g) => ohneTest.has(g.turnier_id)))} /></Card>
        : !t ? <Card title="Willkommen">Unter „Leitung“ das erste Turnier anlegen.</Card>
        : tab === "gruppen" ? gruppen()
        : tab === "ko" ? finalrunde()
        : <>{plan()}{beamer && t.status === "gruppen" && gruppen()}{beamer && ko.length > 0 && finalrunde()}</>}
      {offen && (
        <div role="dialog" aria-modal="true" aria-label="Ergebnis eintragen" className="fixed inset-0 z-20 grid place-items-center bg-black/60 p-4">
          <form className="w-full max-w-sm" onSubmit={async (e) => { e.preventDefault(); const f = new FormData(e.currentTarget); if (await aktion("ergebnis", { spiel_id: offen.id, a: Number(f.get("a")), b: Number(f.get("b")) })) setOffen(null); }}>
            <Card title="Ergebnis (getroffene Becher)">
              {meldung && <p role="alert" className="mb-2 text-primary">{meldung}</p>}
              {(["a", "b"] as const).map((k) => <label key={k} className="mb-2 flex items-center justify-between gap-3">{name(offen[`team_${k}`])}<Input name={k} type="number" min={0} max={50} required className="w-20" defaultValue={offen[`becher_${k}`] ?? ""} /></label>)}
              <div className="flex gap-2"><Button>Speichern</Button><Button type="button" variant="outline" onClick={() => setOffen(null)}>Abbrechen</Button></div>
            </Card>
          </form>
        </div>
      )}
    </div>
  );
}

function Rangliste({ zeilen }: { zeilen: Zeile[] }) {
  if (!zeilen.length) return <p className="text-muted">Noch nichts da.</p>;
  return (
    <table className="w-full text-right text-[0.9em]">
      <thead><tr>{["#", "Name", "Sp", "S", "N", "±"].map((h) => <th key={h} className={h === "Name" ? "text-left" : "px-1"}>{h}</th>)}</tr></thead>
      <tbody>
        {zeilen.map((z, i) => (
          <tr key={z.key} className="border-t border-border">
            <td className="px-1 py-1.5">{i + 1}</td>
            <td className="text-left">{z.name}{z.zusatz && <small className="block text-muted">{z.zusatz}</small>}</td>
            <td className="px-1">{z.sp}</td><td className="px-1">{z.s}</td><td className="px-1">{z.sp - z.s}</td><td className="px-1">{z.d > 0 ? "+" : ""}{z.d}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
