"use client";
import { useEffect, useState } from "react";
import { TERMINE } from "@/lib/termine";

/** Zeigt das naechste Treffen mit Tagen bis zum Start. Rechnet im Browser, damit es nach dem Export aktuell bleibt. */
export function NaechstesGt() {
  const [heute, setHeute] = useState<Date | null>(null);
  useEffect(() => { const t = setTimeout(() => setHeute(new Date()), 0); return () => clearTimeout(t); }, []);
  if (!heute) return <div className="h-48" aria-hidden />;
  const tag = new Date(heute.getFullYear(), heute.getMonth(), heute.getDate());
  const n = TERMINE.find((t) => t.ende >= tag);
  if (!n) return null;
  const tage = Math.round((n.start.getTime() - tag.getTime()) / 864e5);
  return (
    <div className="kante bg-white p-6 text-black">
      <p className="text-sm font-semibold text-[#d40000]">{tage > 0 ? "Nächstes Treffen" : "Gerade unterwegs"}</p>
      <p className="breit mt-1 text-3xl">{n.name}</p>
      <p className="mt-1 text-black/70">{n.zeitraum}</p>
      {tage > 0 && <p className="mt-5 flex items-baseline gap-2"><span className="breit text-6xl tabular-nums">{tage}</span><span className="font-semibold">{tage === 1 ? "Tag noch" : "Tage noch"}</span></p>}
    </div>
  );
}
