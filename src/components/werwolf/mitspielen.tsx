"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Buehne } from "@/components/werwolf/buehne";
import { db } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import { ROLLEN, type Geheim, type Oeffentlich, type Rolle } from "@/lib/werwolf";
import { useWerwolfKanal } from "@/lib/werwolf-kanal";

type Mein = {
  ok: boolean; fehler?: string; dabei: boolean; stand: Oeffentlich | null;
  ich: { name: string; id: number | null; rolle: Rolle | null; lebt: boolean; bm: boolean; geheim: Geheim } | null;
  abstimmung: { art: string; darf: boolean; meine: { ziel: number | null; daten?: { heilen?: boolean; gift?: number | null } | null } | null } | null;
  rudel: { name: string; lebt: boolean; ziel: number | null }[] | null;
};
const FRAGE: Record<string, string> = {
  bm: "Wen wählst du zum Bürgermeister?", tag: "Wen verdächtigst du?", wolf: "Euer Opfer heute Nacht",
  seher: "Wessen Rolle willst du sehen?", jaeger: "Wen nimmst du mit in den Tod?", nachfolger: "Wer wird neuer Bürgermeister?",
};

/** Persönliche Ansicht (Handy oder Computer): Bühne wie am Beamer, darunter nur das, was die eigene Rolle wissen darf. Für vor Ort, online und gemischt. */
export function WerwolfMitspielen({ startRaum }: { startRaum: string | null }) {
  const [raum, setRaum] = useState(startRaum);
  const [eingabe, setEingabe] = useState(startRaum ?? "");
  const [mein, setMein] = useState<Mein | null>(null);
  const [zeigen, setZeigen] = useState(false);
  const [fehler, setFehler] = useState("");
  const [ping, setPing] = useState(0);
  const [einladungen, setEinladungen] = useState<string[]>([]);
  const [hexe, setHexe] = useState<{ heilen: boolean; gift: number | null }>({ heilen: false, gift: null });
  const ganz = useRef<HTMLDivElement>(null);

  // Per E-Mail eingeladen: Räume des eigenen Kontos anbieten bzw. direkt öffnen
  useEffect(() => {
    if (raum) return;
    let aus = false;
    db.rpc("werwolf_meine_raeume").then(({ data }) => {
      const r = data as { ok: boolean; raeume?: string[] } | null;
      if (aus || !r?.ok) return;
      setEinladungen(r.raeume ?? []);
      if (r.raeume?.length === 1 && !startRaum) setRaum(r.raeume[0]);
    });
    return () => { aus = true; };
  }, [raum, startRaum]);

  const { senden } = useWerwolfKanal(raum, (n) => { if (n.typ === "stand" || n.typ === "ping") setPing((p) => p + 1); });
  const laden = useCallback(async () => {
    if (!raum) return;
    const r = (await db.rpc("werwolf_mein", { raum })).data as Mein | null;
    if (!r?.ok) { setFehler(r?.fehler ?? "Verbindungsfehler"); return; }
    setFehler(""); setMein(r);
  }, [raum]);
  useEffect(() => {
    if (!raum) return;
    const t = setTimeout(laden, 0), i = setInterval(laden, 3000);
    return () => { clearTimeout(t); clearInterval(i); };
  }, [raum, laden, ping]);
  const art = mein?.abstimmung?.art, runde = mein?.stand?.runde;
  useEffect(() => { const t = setTimeout(() => setHexe({ heilen: false, gift: null }), 0); return () => clearTimeout(t); }, [art, runde]);

  if (!raum) {
    return (
      <div className="mx-auto grid max-w-sm gap-4">
        {einladungen.length > 0 && (
          <div className="kante brand grid gap-2 p-5 text-white">
            <p className="breit text-lg">Du bist eingeladen</p>
            {einladungen.map((r) => <Button key={r} variant="outline" className="bg-white text-black" onClick={() => setRaum(r)}>Raum {r} öffnen</Button>)}
          </div>
        )}
        <form className="kante grid gap-3 bg-card p-6" onSubmit={(e) => { e.preventDefault(); if (/^\d{4}$/.test(eingabe)) setRaum(eingabe); }}>
          <h2 className="breit text-xl">Mitspielen</h2>
          <p className="text-muted">Die Raumnummer steht auf der Bühne und bei der Spielleitung. Wer per E-Mail eingeladen ist, landet von selbst im Raum.</p>
          <input value={eingabe} onChange={(e) => setEingabe(e.target.value.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" aria-label="Raumnummer" placeholder="1234"
            className="breit h-14 w-full min-w-0 border-b-2 border-border bg-foreground/[.04] px-3 text-center text-3xl tracking-[.3em] outline-none focus:border-primary" />
          <Button disabled={eingabe.length !== 4}>Raum öffnen</Button>
        </form>
      </div>
    );
  }
  if (fehler && !mein) return <div className="kante mx-auto grid max-w-sm gap-3 bg-card p-6"><p role="alert" className="font-semibold text-primary">{fehler}</p><Button variant="outline" onClick={() => setRaum(null)}>Andere Raumnummer</Button></div>;
  if (!mein) return <p className="text-muted">Lädt …</p>;

  const st = mein.stand;
  if (!mein.dabei) {
    return (
      <div className="kante mx-auto grid max-w-sm gap-3 bg-card p-6">
        <h2 className="breit text-xl">Raum {raum}</h2>
        <p className="text-muted">Du spielst mit deinem Spitznamen mit. Die Spielleitung sieht dich dann in der Liste.</p>
        <Button onClick={async () => { const r = (await db.rpc("werwolf_beitreten", { raum })).data as { ok: boolean; fehler?: string } | null; if (!r?.ok) setFehler(r?.fehler ?? "Fehler"); senden({ typ: "ping" }); laden(); }}>Beitreten</Button>
        {fehler && <p role="alert" className="text-sm font-semibold text-primary">{fehler}</p>}
      </div>
    );
  }

  const ich = mein.ich!;
  const ab = mein.abstimmung;
  const g = ich.geheim;
  const rudelNamen = new Set((mein.rudel ?? []).map((w) => w.name));
  const lebende = (st?.spieler ?? []).filter((p) => p.lebt);
  const ziele = lebende.filter((p) => p.id !== ich.id && !(ab?.art === "wolf" && rudelNamen.has(p.name)));

  async function stimmen(ziel: number | null, daten?: { heilen: boolean; gift: number | null }) {
    setMein((m) => m && m.abstimmung ? { ...m, abstimmung: { ...m.abstimmung, meine: { ziel, daten } } } : m);
    const r = (await db.rpc("werwolf_stimmen", { raum: raum!, ziel: ziel as unknown as number, daten: (daten ?? null) as never })).data as { ok: boolean; fehler?: string } | null;
    if (!r?.ok) setFehler(r?.fehler ?? "Nicht gezählt"); else setFehler("");
    senden({ typ: "ping" }); laden();
  }
  const wahlKnopf = (id: number | null, label: React.ReactNode, an: boolean, unter?: string) => (
    <button key={id ?? "n"} type="button" aria-pressed={an} onClick={() => stimmen(id)}
      className={cn("kante kante-s min-h-14 px-3 py-2 text-left font-semibold transition-colors", an ? "brand text-white" : "bg-white/10 text-white hover:bg-white/20")}>
      {label}{unter && <span className="block text-xs font-normal">{unter}</span>}
    </button>
  );

  // Meine Aufgabe erscheint auf der Bühne, nur wenn ich dran bin
  let aufgabe: React.ReactNode = null;
  if (ab?.darf && ab.art === "hexe") {
    aufgabe = (
      <div className="grid gap-3">
        <p className="breit text-xl">Deine Tränke</p>
        <p>Opfer der Werwölfe: <b>{g?.opfer ?? "niemand"}</b></p>
        {g?.heiltrank && g.opfer && (
          <label className="kante kante-s flex items-center gap-3 bg-white/10 p-3 font-semibold">
            <input type="checkbox" checked={hexe.heilen} onChange={(e) => setHexe({ ...hexe, heilen: e.target.checked })} className="size-5 accent-white" /> Heiltrank: {g.opfer} retten
          </label>
        )}
        {g?.gifttrank ? (
          <div className="grid gap-2">
            <p className="font-semibold">Gifttrank auf:</p>
            <div className="grid grid-cols-2 gap-2">
              {[...ziele.map((p) => [p.id, p.name] as const), [null, "Niemand"] as const].map(([id, n]) => (
                <button key={id ?? "n"} type="button" aria-pressed={hexe.gift === id} onClick={() => setHexe({ ...hexe, gift: id })}
                  className={cn("kante kante-s min-h-12 px-3 py-2 text-left font-semibold", hexe.gift === id ? "brand text-white" : "bg-white/10 hover:bg-white/20")}>{n}</button>
              ))}
            </div>
          </div>
        ) : <p>Gifttrank schon benutzt.</p>}
        <Button className="bg-white text-black hover:bg-white/90" onClick={() => stimmen(null, hexe)}>{ab.meine?.daten ? "Änderung speichern" : "Fertig"}</Button>
        {ab.meine?.daten && <p className="text-sm">Gespeichert. Du kannst noch ändern, bis es weitergeht.</p>}
      </div>
    );
  } else if (ab?.darf) {
    const mitNiemand = ab.art === "tag" || ab.art === "jaeger" || ab.art === "nachfolger";
    aufgabe = (
      <div className="grid gap-3">
        <p className="breit text-xl">{FRAGE[ab.art] ?? "Deine Wahl"}</p>
        {ab.art === "tag" && ich.bm && <p className="text-sm">Deine Stimme zählt doppelt, bei Gleichstand entscheidet sie.</p>}
        {ab.art === "wolf" && <p className="text-sm">Nur ihr Werwölfe seht das. Erst wenn alle dasselbe Opfer wählen, geht es weiter.</p>}
        <div className="grid grid-cols-2 gap-2">
          {ziele.map((p) => wahlKnopf(p.id, <>{p.bm && "★ "}{p.name}</>, ab.meine?.ziel === p.id,
            ab.art === "wolf" ? (mein.rudel ?? []).filter((w) => w.ziel === p.id && w.name !== ich.name).map((w) => w.name).join(", ") || undefined : undefined))}
          {mitNiemand && wahlKnopf(null, "Niemand", !!ab.meine && ab.meine.ziel === null)}
        </div>
        <p className="text-sm">{ab.meine ? "Gezählt. Du kannst noch ändern, bis es weitergeht." : "Tippe eine Person an."}</p>
      </div>
    );
  }
  const seherErgebnis = ab?.art === "seher" && g?.gesehen?.find((w) => w.runde === st?.runde);

  return (
    <div ref={ganz} className="grid gap-4 bg-background [&:fullscreen]:overflow-y-auto [&:fullscreen]:p-4">
      <Buehne stand={st} raum={raum} eingebettet vollbildZiel={ganz}
        rechts={<button type="button" className="underline decoration-2 underline-offset-4" onClick={async () => { await db.rpc("werwolf_austreten", { raum }); senden({ typ: "ping" }); setMein(null); setRaum(null); }}>Verlassen</button>}>
        {seherErgebnis ? (
          <div className="kante max-w-xl bg-black/80 p-5 ring-2 ring-white/70" style={{ animation: "ww-auf .5s ease-out both" }}>
            <p className="text-sm">Nur für dich</p>
            <p className="breit text-3xl">{seherErgebnis.name} ist {seherErgebnis.werwolf ? "ein Werwolf" : "kein Werwolf"}.</p>
          </div>
        ) : aufgabe && <div className="kante max-w-xl bg-black/80 p-5 ring-2 ring-white/70" style={{ animation: "ww-auf .5s ease-out both" }}>{aufgabe}</div>}
      </Buehne>

      <div className="grid gap-4 md:grid-cols-2">
        {ich.rolle ? (
          <button type="button" onClick={() => setZeigen((z) => !z)} aria-expanded={zeigen}
            className={cn("kante p-5 text-left transition-colors", zeigen ? "bg-card ring-2 ring-primary" : "bg-foreground/[.07] hover:bg-foreground/[.1]")}>
            {zeigen ? (
              <span key={`${ich.rolle}-${zeigen}`} className="ani-drehen block">
                <span className="text-sm text-muted">{ich.name}{ich.bm && " · ★ Bürgermeister"} · antippen zum Verdecken</span>
                <span className={cn("breit block text-4xl", ich.rolle === "werwolf" && "text-primary")}>{ROLLEN[ich.rolle].name}</span>
                <span className="mt-2 block">{ROLLEN[ich.rolle].text}</span>
                {mein.rudel && mein.rudel.length > 1 && <span className="mt-2 block font-semibold">Dein Rudel: {mein.rudel.filter((w) => w.name !== ich.name).map((w) => `${w.name}${w.lebt ? "" : " (tot)"}`).join(", ")}</span>}
                {ich.rolle === "hexe" && g && <span className="mt-2 block text-sm">Heiltrank {g.heiltrank ? "noch da" : "benutzt"} · Gifttrank {g.gifttrank ? "noch da" : "benutzt"}</span>}
                {ich.rolle === "seher" && !!g?.gesehen?.length && (
                  <span className="mt-3 grid gap-1 text-sm">
                    {g.gesehen.map((w) => <span key={`${w.runde}-${w.name}`} className="flex justify-between gap-3"><span>Nacht {w.runde}: <b>{w.name}</b></span><b className={w.werwolf ? "text-primary" : ""}>{w.werwolf ? "Werwolf" : "kein Werwolf"}</b></span>)}
                  </span>
                )}
              </span>
            ) : <span className="breit text-xl">Meine Rolle ansehen<span className="block text-sm font-normal text-muted">Nur antippen, wenn keiner mitschaut.</span></span>}
          </button>
        ) : <p className="kante bg-foreground/[.06] p-5 font-semibold">{st?.phase === "aufbau" || !st?.phase ? "Du bist dabei. Warte, bis die Rollen verteilt werden." : "Du bist beigetreten. Warte, bis dich die Spielleitung ins laufende Spiel holt."}</p>}
        {!ich.lebt && st?.phase !== "ende" && <p className="ani-wackeln kante bg-black p-5 font-semibold text-white">Du bist tot. Bitte nicht mehr mitreden oder abstimmen.</p>}
      </div>
      {st?.phase === "nacht" && !aufgabe && <p className="text-sm text-muted">Es ist Nacht. Wenn du dran bist, erscheint deine Aufgabe auf der Bühne.</p>}
      {fehler && <p role="alert" className="text-sm font-semibold text-primary">{fehler}</p>}
    </div>
  );
}
