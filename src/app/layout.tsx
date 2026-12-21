import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { AnsichtLeiste } from "@/components/ansicht-leiste";
import { ChatFenster } from "@/components/chat";
import { Zugang } from "@/components/zugang";
import { EasterEggs } from "@/components/easter-eggs";
import { Navigation } from "@/components/navigation";
import { Online } from "@/components/online";
import { Playlist } from "@/components/playlist";
import logo from "@/lib/logo.png";
import "./globals.css";

export const metadata: Metadata = {
  title: "Exclusive. e.V.",
  description: "Verein für gemeinsame Freizeit mit Sitz in Köln",
  // Nicht in Suchmaschinen und nicht für KI-Training: gilt für alle Seiten
  robots: { index: false, follow: false, nocache: true, noimageindex: true, googleBot: { index: false, follow: false, noimageindex: true } },
  other: { robots: "noai, noimageai", "GPTBot": "noindex, nofollow", "CCBot": "noindex, nofollow" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de">
      <body className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-30 bg-black text-white print:hidden">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 md:px-8">
            <Link href="/" aria-label="Zur Startseite" className="flex shrink-0 items-center gap-3">
              <Image src={logo} alt="" priority className="h-10 w-auto bg-white p-1 kante kante-s" />
              <span className="breit hidden text-lg sm:inline">Exclusive<span className="text-[#e30009]">.</span></span>
            </Link>
            <div className="flex min-w-0 items-center gap-2">
              <Online />
              <Navigation />
            </div>
          </div>
          <div className="brand h-[3px]" />
          <AnsichtLeiste />
        </header>
        <main className="flex-1"><Zugang>{children}</Zugang></main>
        <Playlist />
        <EasterEggs />
        <ChatFenster />
        <footer className="border-t border-white/10 bg-black text-sm text-white/70">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 md:px-8">
            <span>Exclusive. e.V., Sitz in Köln · Mit KI erstellt</span>
            <span className="flex flex-wrap gap-5">
              <a className="hover:text-white" href="mailto:exclusive.verein@gmail.com">exclusive.verein@gmail.com</a>
              <a className="hover:text-white" href="https://www.instagram.com/exclusivepunkt" target="_blank" rel="noopener noreferrer">Instagram</a>
              <a className="hover:text-white" href="https://github.com/exclusiveverein/website" target="_blank" rel="noopener noreferrer">GitHub</a>
              <Link className="hover:text-white" href="/datenschutz">Datenschutz</Link>
            </span>
          </div>
        </footer>
      </body>
    </html>
  );
}
