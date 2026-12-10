"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { TERMINE, treffenLink } from "@/lib/termine";

/** Nächstes Treffen mit Tagen bis zum Start, als ruhige Zeile im Kopfbereich. Rechnet im Browser, damit es nach dem Export aktuell bleibt. */
export function NaechstesGt() {
  const [heute, setHeute] = useState<Date | null>(null);
  useEffect(() => { const t = setTimeout(() => setHeute(new Date()), 0); return () => clearTimeout(t); }, []);
  if (!heute) return <div className="mt-10 h-20" aria-hidden />;
  const tag = new Date(heute.getFullYear(), heute.getMonth(), heute.getDate());
  const n = TERMINE.find((t) => t.ende >= tag);
  if (!n) return null;
  const tage = Math.round((n.start.getTime() - tag.getTime()) / 864e5);
  return (
    <div className="mt-10 flex max-w-lg items-center gap-5 border-l-4 border-[#e30009] pl-5">
      {tage > 0 && <span className="breit shrink-0 whitespace-nowrap text-6xl leading-none tabular-nums">{tage}</span>}
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-white/60">{tage > 0 ? `${tage === 1 ? "Tag" : "Tage"} bis zum nächsten Treffen` : "Gerade unterwegs"}</span>
        <Link href={treffenLink(n.gt)} className="breit block text-xl underline-offset-4 hover:underline">{n.name}</Link>
        <span className="block text-sm text-white/70">{n.zeitraum} · <a href={n.ort.link} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-white">{n.ort.name}</a></span>
      </span>
    </div>
  );
}
