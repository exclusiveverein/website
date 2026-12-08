import { FlunkyFeld } from "@/components/illustrationen";
import { INHALT } from "@/lib/inhalte";

/** Flunkyball-Regeln für den One-Pager. */

function Liste({ titel, punkte }: { titel: string; punkte: [string, string][] }) {
  return (
    <div className="kante bg-card p-5">
      <h3 className="breit text-xl">{titel}</h3>
      <dl className="mt-3">
        {punkte.map(([k, v]) => (
          <div key={k} className="border-t border-border py-2.5">
            <dt className="font-semibold">{k}</dt>
            <dd className="text-muted">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function Flunkyball() {
  const { ablauf: ABLAUF, strafen: STRAFEN } = INHALT.regeln.flunkyball;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="mx-auto w-full max-w-3xl md:col-span-2"><FlunkyFeld /></div>
      <Liste titel="So wird gespielt" punkte={ABLAUF} />
      <Liste titel="Strafen" punkte={STRAFEN} />
    </div>
  );
}
