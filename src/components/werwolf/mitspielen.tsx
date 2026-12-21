"use client";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import { ANSAGE, ROLLEN, type Oeffentlich, type Rolle } from "@/lib/werwolf";
import { useWerwolfKanal } from "@/lib/werwolf-kanal";

type Mein = {
  ok: boolean; fehler?: string; dabei: boolean; stand: Partial<Oeffentlich>;
  ich: { name: string; id: number | null; rolle: Rolle | null; lebt: boolean; bm: boolean } | null;
  abstimmung: { art: "wolf" | "bm" | "tag"; darf: boolean; meine: { ziel: number | null } | null } | null;
  rudel: { name: string; lebt: boolean; ziel: number | null }[] | null;
};
const FRAGE = { bm: "Wen wählst du zum Bürgermeister?", tag: "Wen verdächtigst du?", wolf: "Euer Opfer heute Nacht" } as const;

/** Handy eines Mitspielers: mit dem eigenen Konto beitreten, eigene Rolle sehen, abstimmen. */
export function WerwolfMitspielen({ startRaum }: { startRaum: string | null }) {
  const [raum, setRaum] = useState(startRaum);
  const [eingabe, setEingabe] = useState(startRaum ?? "");
  const [mein, setMein] = useState<Mein | null>(null);
  const [zeigen, setZeigen] = useState(false);
  const [fehler, setFehler] = useState("");
  const [ping, setPing] = useState(0);

  const { senden } = useWerwolfKanal(raum, (n) => { if (n.typ === "stand" || n.typ === "ping") setPing((p) => p + 1); });

  const laden = useCallback(async () => {
    if (!raum) return;
    const r = (await db.rpc("werwolf_mein", { raum })).data as Mein | null;
    if (!r?.ok) { setFehler(r?.fehler ?? "Verbindungsfehler"); return; }
    setFehler(""); setMein(r);
  }, [raum]);
  useEffect(() => {
    if (!raum) return;
    const t = setTimeout(laden, 0), i = setInterval(laden, 4000);
    return () => { clearTimeout(t); clearInterval(i); };
  }, [raum, laden, ping]);

  if (!raum) {
    return (
      <form className="kante mx-auto grid max-w-sm gap-3 bg-card p-6" onSubmit={(e) => { e.preventDefault(); if (/^\d{4}$/.test(eingabe)) setRaum(eingabe); }}>
        <h2 className="breit text-xl">Mitspielen</h2>
        <p className="text-muted">Die Raumnummer steht am Beamer und bei der Spielleitung.</p>
        <input value={eingabe} onChange={(e) => setEingabe(e.target.value.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" aria-label="Raumnummer" placeholder="1234"
          className="breit h-14 border-b-2 border-border bg-foreground/[.04] px-3 text-center text-3xl tracking-[.3em] outline-none focus:border-primary" />
        <Button disabled={eingabe.length !== 4}>Raum öffnen</Button>
      </form>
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
  const nacht = st.phase === "nacht";
  const titel = st.phase === "nacht" ? `Nacht ${st.runde}` : st.phase === "morgen" ? `Morgen ${st.runde}` : st.phase === "tag" ? `Tag ${st.runde}` : st.phase === "ende" ? "Spielende" : "Werwolf";
  const rudelNamen = new Set((mein.rudel ?? []).map((w) => w.name));
  const ziele = (st.spieler ?? []).filter((p) => p.lebt && p.id !== ich.id && !(ab?.art === "wolf" && rudelNamen.has(p.name)));

  async function stimmen(ziel: number | null) {
    setMein((m) => m && m.abstimmung ? { ...m, abstimmung: { ...m.abstimmung, meine: { ziel } } } : m);
    const r = (await db.rpc("werwolf_stimmen", { raum: raum!, ziel: ziel as unknown as number })).data as { ok: boolean; fehler?: string } | null;
    if (!r?.ok) setFehler(r?.fehler ?? "Stimme nicht gezählt"); else setFehler("");
    senden({ typ: "ping" }); laden();
  }

  return (
    <div className={cn("mx-auto grid max-w-md gap-4", nacht && "rounded-none")}>
      <div className={cn("kante p-5", nacht ? "bg-black text-white" : "brand text-white")}>
        <p className="text-sm font-semibold text-white/85">Raum {raum} · {ich.name}{ich.bm && " · ★ Bürgermeister"}</p>
        <h2 className="breit mt-1 text-3xl">{titel}</h2>
        <p className="mt-1 text-white/90">{st.phase === "nacht" && st.schritt ? ANSAGE[st.schritt] : st.phase === "ende" ? (st.gewinner === "wolf" ? "Die Werwölfe gewinnen." : st.gewinner === "dorf" ? "Das Dorf gewinnt." : "Niemand überlebt.") : st.phase === "aufbau" ? "Warte, bis die Rollen verteilt werden." : "Schau auf den Beamer."}</p>
      </div>

      {ich.rolle ? (
        <button type="button" onClick={() => setZeigen((z) => !z)} aria-expanded={zeigen}
          className={cn("kante p-5 text-left", zeigen ? "bg-card ring-2 ring-primary" : "bg-foreground/[.07]")}>
          {zeigen ? (
            <>
              <span className="text-sm text-muted">Deine Rolle (antippen zum Verdecken)</span>
              <span className={cn("breit block text-4xl", ich.rolle === "werwolf" && "text-primary")}>{ROLLEN[ich.rolle].name}</span>
              <span className="mt-2 block">{ROLLEN[ich.rolle].text}</span>
              {mein.rudel && mein.rudel.length > 1 && <span className="mt-2 block font-semibold">Dein Rudel: {mein.rudel.filter((w) => w.name !== ich.name).map((w) => `${w.name}${w.lebt ? "" : " (tot)"}`).join(", ")}</span>}
            </>
          ) : <span className="breit text-xl">Rolle ansehen <span className="block text-sm font-normal text-muted">Nur antippen, wenn keiner mitschaut.</span></span>}
        </button>
      ) : st.phase !== "aufbau" ? <p className="kante bg-foreground/[.06] p-4 text-muted">Du bist in diesem Spiel nicht dabei. Die Spielleitung kann dich beim nächsten Spiel mitnehmen.</p> : null}

      {!ich.lebt && st.phase !== "ende" && <p className="kante bg-black p-4 font-semibold text-white">Du bist tot. Bitte nicht mehr mitreden oder abstimmen.</p>}

      {ab?.darf && (
        <div className="kante grid gap-3 bg-card p-5">
          <h3 className="breit text-xl">{FRAGE[ab.art]}</h3>
          {ab.art === "tag" && ich.bm && <p className="text-sm text-muted">Deine Stimme zählt doppelt.</p>}
          {ab.art === "wolf" && <p className="text-sm text-muted">Nur ihr Werwölfe seht das. Einigt euch, die Spielleitung bestätigt.</p>}
          <div className="grid grid-cols-2 gap-2">
            {ziele.map((p) => {
              const wolfstimmen = (mein.rudel ?? []).filter((w) => w.ziel === p.id && w.name !== ich.name).map((w) => w.name);
              return (
                <button key={p.id} type="button" aria-pressed={ab.meine?.ziel === p.id} onClick={() => stimmen(p.id)}
                  className={cn("kante kante-s min-h-14 px-3 py-2 text-left font-semibold", ab.meine?.ziel === p.id ? "brand text-white" : "bg-foreground/[.07] active:bg-foreground/[.14]")}>
                  {p.bm && "★ "}{p.name}
                  {wolfstimmen.length > 0 && <span className="block text-xs font-normal">auch: {wolfstimmen.join(", ")}</span>}
                </button>
              );
            })}
            {ab.art === "tag" && (
              <button type="button" aria-pressed={!!ab.meine && ab.meine.ziel === null} onClick={() => stimmen(null)}
                className={cn("kante kante-s min-h-14 px-3 py-2 text-left font-semibold", ab.meine && ab.meine.ziel === null ? "bg-foreground text-background" : "bg-foreground/[.07]")}>Niemand</button>
            )}
          </div>
          <p className="text-sm text-muted">{ab.meine ? "Gezählt. Du kannst deine Stimme noch ändern." : "Tippe eine Person an."}</p>
        </div>
      )}
      {fehler && <p role="alert" className="text-sm font-semibold text-primary">{fehler}</p>}

      <button type="button" className="justify-self-start text-sm text-muted underline underline-offset-4"
        onClick={async () => { await db.rpc("werwolf_austreten", { raum }); senden({ typ: "ping" }); setMein(null); setRaum(null); }}>Raum verlassen</button>
    </div>
  );
}
