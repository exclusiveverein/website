import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Playlist } from "@/components/playlist";
import logo from "@/lib/logo.png";
import "./globals.css";

export const metadata: Metadata = { title: "Exclusive. e.V." };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de">
      <body>
        <header className="bg-black text-white print:hidden">
          <Link href="/" className="mx-auto flex max-w-5xl items-center gap-4 p-4">
            <Image src={logo} alt="Logo Exclusive. e.V." priority className="h-auto w-20 rounded-lg bg-white p-1.5" />
            <span className="text-2xl font-bold">Exclusive<span className="text-[#e30009]">.</span> e.V.</span>
          </Link>
          <div className="brand h-1" />
        </header>
        <nav className="flex flex-wrap justify-center gap-2 p-3 text-sm">
          {[["/#ueber", "Über uns"], ["/#termine", "Termine"], ["/#galerie", "Galerie"], ["#playlist", "Playlist"], ["/turnier", "Bier-Pong"], ["/intern", "Mitglieder"]].map(([href, label]) => (
            <Link key={href} href={href} className="rounded-md border border-border bg-card px-3 py-2">{label}</Link>
          ))}
        </nav>
        <main className="mx-auto max-w-5xl px-4">{children}<Playlist /></main>
        <footer className="flex flex-wrap justify-center gap-4 p-4 text-center"><a href="https://www.instagram.com/exclusivepunkt" target="_blank" rel="noopener noreferrer" className="text-primary underline">Instagram</a><Link href="/impressum" className="text-primary underline">Impressum &amp; Datenschutz</Link></footer>
      </body>
    </html>
  );
}
