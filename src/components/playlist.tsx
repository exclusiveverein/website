import { Card } from "@/components/ui/card";

const ID = "303TzzcGagoMaaYQXfup04";

export function Playlist() {
  return (
    <Card id="playlist" title="Unsere Playlist" className="mx-auto mt-6 max-w-3xl print:hidden">
      <iframe title="Spotify-Playlist Exclusive. e.V." src={`https://open.spotify.com/embed/playlist/${ID}?theme=0`} className="h-[352px] w-full rounded-xl border-0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" />
      <a className="mt-2 inline-block text-primary underline" href={`https://open.spotify.com/playlist/${ID}`} target="_blank" rel="noopener noreferrer">In Spotify öffnen</a>
    </Card>
  );
}
