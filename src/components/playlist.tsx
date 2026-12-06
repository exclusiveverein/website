import Link from "next/link";

const ID = "303TzzcGagoMaaYQXfup04";

export function Playlist() {
  return (
    <section id="playlist" className="bg-black text-white print:hidden" aria-labelledby="playlist-titel">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-12 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] md:items-center md:px-8">
        <div>
          <h2 id="playlist-titel" className="breit text-3xl">Unsere Playlist</h2>
          <p className="mt-3 max-w-sm text-white/70">Was auf unseren GTs läuft. Neue Wünsche gern in die Gruppe.</p>
          <a className="mt-4 inline-block font-semibold text-[#ff3b3f] underline underline-offset-4" href={`https://open.spotify.com/playlist/${ID}`} target="_blank" rel="noopener noreferrer">In Spotify öffnen</a>
        </div>
        <div>
          <iframe title="Spotify-Playlist Exclusive. e.V." src={`https://open.spotify.com/embed/playlist/${ID}?theme=0`} className="kante h-[352px] w-full border-0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" />
          <p className="mt-2 text-xs text-white/55">Hinweis: Der Spotify-Player wird von Spotify geladen. Dabei werden Daten wie deine IP-Adresse an Spotify übertragen, und Spotify kann Cookies setzen. Mehr dazu in der <Link className="underline" href="/impressum#datenschutz">Datenschutzerklärung</Link>.</p>
        </div>
      </div>
    </section>
  );
}
