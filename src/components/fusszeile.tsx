"use client";
import Link from "next/link";
import { useKonto } from "@/lib/use-konto";
import { Playlist } from "@/components/playlist";

/** Playlist und Fußzeile. Nicht-Mitglieder sehen nur Name, E-Mail und Instagram; den Datenschutz finden sie im Anmeldeformular. */
export function Fusszeile() {
  const { aktiv } = useKonto();
  return (
    <>
      {aktiv && <Playlist />}
      <footer className="border-t border-white/10 bg-black text-sm text-white/70">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 md:px-8">
          <span>Exclusive. e.V., Sitz in Köln{aktiv && " · Mit KI erstellt"}</span>
          <span className="flex flex-wrap gap-5">
            <a className="hover:text-white" href="mailto:exclusive.verein@gmail.com">exclusive.verein@gmail.com</a>
            <a className="hover:text-white" href="https://www.instagram.com/exclusivepunkt" target="_blank" rel="noopener noreferrer">Instagram</a>
            {aktiv && <a className="hover:text-white" href="https://github.com/exclusiveverein/website" target="_blank" rel="noopener noreferrer">GitHub</a>}
            {aktiv && <Link className="hover:text-white" href="/datenschutz">Datenschutz</Link>}
          </span>
        </div>
      </footer>
    </>
  );
}
