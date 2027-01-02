"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { pushLage, pushProbe, pushSetzen, pushStand, type PushArt, type PushLage } from "@/lib/push";

const WAHL: [PushArt, string, string][] = [
  ["alle", "Bei jeder Nachricht", "Wie in einer Gruppe im Messenger"],
  ["erwaehnt", "Nur wenn mich jemand taggt", "Bei @Spitzname und @alle"],
  ["aus", "Aus", "Keine Benachrichtigungen auf diesem Gerät"],
];

/** Einstellung für Push-Benachrichtigungen aus dem Chat, je Gerät. */
export function PushEinstellung() {
  const [lage, setLage] = useState<PushLage | null>(null);
  const [art, setArt] = useState<PushArt>("aus");
  const [laeuft, setLaeuft] = useState(false);
  const [meldung, setMeldung] = useState<{ text: string; fehler: boolean } | null>(null);

  useEffect(() => {
    let weg = false;
    (async () => {
      const l = pushLage();
      const a = l === "geht" ? await pushStand() : "aus";
      if (!weg) { setLage(l); setArt(a); }
    })();
    return () => { weg = true; };
  }, []);

  async function waehlen(neu: PushArt) {
    if (neu === art || laeuft) return;
    setLaeuft(true); setMeldung(null);
    const fehler = await pushSetzen(neu);
    if (fehler) setMeldung({ text: fehler, fehler: true });
    else {
      setArt(neu);
      setMeldung({ text: neu === "aus" ? "Auf diesem Gerät kommen keine Benachrichtigungen mehr." : "Gespeichert. Mit „Probe schicken“ siehst du, ob es ankommt.", fehler: false });
    }
    setLage(pushLage());
    setLaeuft(false);
  }

  async function probe() {
    setLaeuft(true); setMeldung(null);
    const fehler = await pushProbe();
    setMeldung(fehler ? { text: fehler, fehler: true } : { text: "Probe ist unterwegs, gleich sollte sie auftauchen.", fehler: false });
    setLaeuft(false);
  }

  return (
    <div className="grid gap-2 border-b border-border bg-card p-3 text-sm">
      <p className="font-semibold">Benachrichtigungen auf diesem Gerät</p>
      {lage === null ? <p className="text-muted">Lädt …</p>
        : lage === "homescreen" ? (
          <>
            <p>Am iPhone und iPad schickt Apple Benachrichtigungen nur an Seiten auf dem Home-Bildschirm.</p>
            <ol className="grid list-decimal gap-1 pl-5">
              <li>Auf „Teilen“ tippen (Safari unten, Chrome oben in der Adressleiste).</li>
              <li>„Zum Home-Bildschirm“ wählen und bestätigen.</li>
              <li>Die Seite über das neue Symbol öffnen, dort einmal anmelden und hier einschalten.</li>
            </ol>
          </>
        )
        : lage === "nein" ? <p className="text-muted">Dieser Browser kann keine Benachrichtigungen schicken. Am Handy geht es mit Chrome oder Safari.</p>
        : lage === "blockiert" ? <p>Benachrichtigungen sind für diese Seite blockiert. Erlaube sie in den Einstellungen des Browsers für diese Seite und öffne den Chat dann neu.</p>
        : (
          <>
            <div role="radiogroup" aria-label="Wann benachrichtigen" className="grid gap-1">
              {WAHL.map(([w, titel, hinweis]) => (
                <button key={w} type="button" role="radio" aria-checked={art === w} disabled={laeuft} onClick={() => waehlen(w)}
                  className={cn("kante kante-s flex items-center gap-3 px-3 py-2 text-left disabled:opacity-60", art === w ? "bg-foreground text-background" : "bg-foreground/[.06] hover:bg-foreground/[.12]")}>
                  <span aria-hidden className={cn("size-3 shrink-0 rotate-45 border-2", art === w ? "border-background bg-primary" : "border-foreground/40")} />
                  <span className="grid">
                    <span className="font-semibold">{titel}</span>
                    <span className={cn("text-xs", art === w ? "text-background/70" : "text-muted")}>{hinweis}</span>
                  </span>
                </button>
              ))}
            </div>
            {art !== "aus" && <Button size="sm" variant="outline" className="justify-self-start" disabled={laeuft} onClick={probe}>Probe schicken</Button>}
          </>
        )}
      {meldung && <p role="status" className={meldung.fehler ? "font-semibold text-primary" : "text-muted"}>{meldung.text}</p>}
    </div>
  );
}
