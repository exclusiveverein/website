"use client";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

/** Eigener Bestaetigungsdialog statt Browser-Popup. */
export function Bestaetigen({ titel, frage, aktion, onBestaetigt, ausloeser }: {
  titel: string; frage: string; aktion: string; onBestaetigt: () => void;
  ausloeser: (oeffnen: () => void) => React.ReactNode;
}) {
  const [offen, setOffen] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (offen) ref.current?.showModal(); else ref.current?.close(); }, [offen]);
  return (
    <>
      {ausloeser(() => setOffen(true))}
      <dialog ref={ref} onClose={() => setOffen(false)} aria-labelledby="bestaetigen-titel" className="kante m-auto w-[min(92vw,420px)] bg-card p-6 text-foreground backdrop:bg-black/60">
        <p id="bestaetigen-titel" className="breit text-lg">{titel}</p>
        <p className="mt-2 text-muted">{frage}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button onClick={() => { setOffen(false); onBestaetigt(); }}>{aktion}</Button>
          <Button variant="outline" onClick={() => setOffen(false)}>Abbrechen</Button>
        </div>
      </dialog>
    </>
  );
}
