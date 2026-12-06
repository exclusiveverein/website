"use client";
import { useEffect } from "react";
import { useTurniere } from "@/lib/use-turniere";

/** Leitet auf das neueste Turnier eines Spiels weiter, sonst auf die Übersicht. */
export function ZumTurnier({ spiel }: { spiel: "beerpong" | "flunkyball" }) {
  const { geladen, turniere } = useTurniere();
  useEffect(() => {
    if (!geladen) return;
    const t = turniere.find((x) => x.spiel === spiel && !x.name.startsWith("TEST"));
    const basis = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
    location.replace(t ? `${basis}/turnier/?id=${t.id}${location.hash}` : `${basis}/turniere/`);
  }, [geladen, turniere, spiel]);
  return <p className="py-16 text-center text-muted">Weiter zum Turnier …</p>;
}
