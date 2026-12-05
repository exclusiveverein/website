import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { Spiel } from "@/lib/supabase";

export function ErgebnisDialog({ spiel, name, meldung, speichern, schliessen }: {
  spiel: Spiel; name: (id: string | null) => string; meldung: string;
  speichern: (a: number, b: number) => void; schliessen: () => void;
}) {
  return (
    <div role="dialog" aria-modal="true" aria-label="Ergebnis eintragen" className="fixed inset-0 z-20 grid place-items-center bg-black/60 p-4 text-base">
      <form className="w-full max-w-sm" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); speichern(Number(f.get("a")), Number(f.get("b"))); }}>
        <Card title="Ergebnis (getroffene Becher)">
          {meldung && <p role="alert" className="mb-2 text-primary">{meldung}</p>}
          {(["a", "b"] as const).map((k) => (
            <label key={k} className="mb-2 flex items-center justify-between gap-3">{name(spiel[`team_${k}`])}
              <Input name={k} type="number" inputMode="numeric" min={0} max={50} required className="w-20" defaultValue={spiel[`becher_${k}`] ?? ""} />
            </label>
          ))}
          <div className="flex gap-2"><Button>Speichern</Button><Button type="button" variant="outline" onClick={schliessen}>Abbrechen</Button></div>
        </Card>
      </form>
    </div>
  );
}
