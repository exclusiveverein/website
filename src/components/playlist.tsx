"use client";
import { useEffect, useState } from "react";
import { lesen, schreiben } from "@/lib/rekord";

const ID = "303TzzcGagoMaaYQXfup04";

/** Spotify lädt erst nach Zustimmung; die Zustimmung merkt sich der Browser, danach lädt der Player sofort. */
export function Playlist() {
  const [an, setAn] = useState(false);
  useEffect(() => { const t = setTimeout(() => setAn(lesen("spotify") === 1), 0); return () => clearTimeout(t); }, []);
  return (
    <section id="playlist" className="bg-black text-white print:hidden" aria-labelledby="playlist-titel">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-12 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] md:items-center md:px-8">
        <div>
          <h2 id="playlist-titel" className="breit text-3xl">Unsere Playlist</h2>
          <p className="mt-3 max-w-sm text-white/70">Was auf unseren GTs läuft. Neue Wünsche gern in die Gruppe.</p>
          <a className="mt-4 inline-block font-semibold text-[#ff3b3f] underline underline-offset-4" href={`https://open.spotify.com/playlist/${ID}`} target="_blank" rel="noopener noreferrer">In Spotify öffnen</a>
          {an && <button type="button" className="mt-3 block text-sm text-white/60 underline underline-offset-4" onClick={() => { schreiben("spotify", 0); setAn(false); }}>Player wieder ausblenden</button>}
        </div>
        {an ? (
          <iframe title="Spotify-Playlist Exclusive. e.V." src={`https://open.spotify.com/embed/playlist/${ID}?theme=0`} className="kante h-[352px] w-full border-0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" />
        ) : (
          <div className="kante grid h-[352px] place-items-center bg-white/5 p-6 text-center">
            <div>
              <p className="breit text-xl">Spotify-Player laden?</p>
              <p className="mx-auto mt-2 max-w-sm text-sm text-white/65">Dabei werden Daten wie deine IP-Adresse an Spotify übertragen. Dein Browser merkt sich die Entscheidung.</p>
              <button type="button" onClick={() => { schreiben("spotify", 1); setAn(true); }} className="kante kante-s brand mt-5 px-5 py-3 font-semibold text-white">Player laden</button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
