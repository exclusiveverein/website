import type { Metadata, Viewport } from "next";
import Image from "next/image";
import Link from "next/link";
import { AnsichtLeiste } from "@/components/ansicht-leiste";
import { ChatFenster } from "@/components/chat";
import { Zugang } from "@/components/zugang";
import { EasterEggs } from "@/components/easter-eggs";
import { Navigation } from "@/components/navigation";
import { Online } from "@/components/online";
import { Fusszeile } from "@/components/fusszeile";
import logo from "@/lib/logo.png";
import "./globals.css";

export const metadata: Metadata = {
  title: "Exclusive. e.V.",
  description: "Verein für gemeinsame Freizeit mit Sitz in Köln",
  // Nicht in Suchmaschinen und nicht für KI-Training: gilt für alle Seiten
  robots: { index: false, follow: false, nocache: true, noimageindex: true, googleBot: { index: false, follow: false, noimageindex: true } },
  other: { robots: "noai, noimageai", "GPTBot": "noindex, nofollow", "CCBot": "noindex, nofollow" },
  // Als App auf dem Home-Bildschirm (nötig für Benachrichtigungen am iPhone)
  manifest: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/manifest.webmanifest`,
  appleWebApp: { capable: true, title: "Exclusive.", statusBarStyle: "black" },
};

export const viewport: Viewport = { themeColor: "#000000" };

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
        <EasterEggs />
        <ChatFenster />
        <Fusszeile />
      </body>
    </html>
  );
}
