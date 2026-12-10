"use client";
import Link from "next/link";
import { useTurniere } from "@/lib/use-turniere";

const SPIELNAME = { beerpong: "Beerpong", flunkyball: "Flunkyball" } as const;
const INFO = {
  beerpong: "Zwei Töpfe, Gruppenphase, Turnierbaum. Ergebnisse trägt jeder am Handy ein.",
  flunkyball: "Zweierteams, Gruppenphase, Turnierbaum. Gewertet werden Siege und Strafbiere.",
} as const;

/** Kurzer Stand des Turniers eines Treffens; das Turnier selbst hat eine eigene Seite. */
export function TurnierKasten({ gt, spiel, text }: { gt: string; spiel: "beerpong" | "flunkyball"; text?: string }) {
  const { geladen, turniere, teams, spiele } = useTurniere();
  const t = turniere.find((x) => x.spiel === spiel && x.gt === gt);
  const meine = teams.filter((x) => x.turnier_id === t?.id);
  const partien = spiele.filter((s) => s.turnier_id === t?.id);
  const gespielt = partien.filter((s) => s.becher_a !== null).length;
  const name = (id: string | null) => teams.find((x) => x.id === id)?.name ?? "offen";
  const live = partien.filter((s) => s.becher_a === null && s.tisch).sort((a, b) => a.tisch! - b.tisch!);
  const finale = partien.filter((s) => s.phase === "ko").sort((a, b) => b.runde - a.runde || b.position - a.position)[0];
  const sieger = t?.status === "fertig" && finale ? name((finale.becher_a ?? 0) > (finale.becher_b ?? 0) ? finale.team_a : finale.team_b) : null;
  const stand = !geladen ? "Lädt …" : !t ? "Noch nicht ausgelost." : sieger ? `Sieger: ${sieger}` : `${meine.length} Teams · ${t.status === "gruppen" ? "Gruppenphase" : "K.-o.-Runde"} · ${gespielt} von ${partien.length} Spielen gespielt`;

  return (
    <div className="kante brand grid gap-6 p-6 text-white md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:items-center md:p-8">
      <div>
        <h2 className="breit text-[clamp(32px,5vw,52px)]">{SPIELNAME[spiel]}</h2>
        <p className="mt-2 text-white/85">{text ? `${text} ` : ""}{INFO[spiel]}</p>
        <p className="mt-4 font-semibold">{stand}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href={t ? `/turnier/?id=${t.id}` : "/turniere"} className="kante kante-s bg-white px-5 py-3 font-semibold text-black">Zum Turnier</Link>
          <Link href={`/#regeln-${spiel}`} className="kante kante-s bg-white/15 px-5 py-3 font-semibold text-white ring-1 ring-inset ring-white/60 transition-colors hover:bg-white/25">Regeln</Link>
        </div>
      </div>
      {live.length > 0 && (
        <ul className="grid gap-2">
          {live.map((s) => (
            <li key={s.id} className="kante kante-s bg-black/30 p-3">
              <span className="text-xs font-semibold text-white/70">Tisch {s.tisch}</span>
              <span className="block font-semibold">{name(s.team_a)} gegen {name(s.team_b)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
