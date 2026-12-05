"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const ID = "303TzzcGagoMaaYQXfup04";

/** Spotify wird erst nach Klick geladen (Datenschutz). */
export function Playlist() {
  const [an, setAn] = useState(false);
  return (
    <Card id="playlist" title="Unsere Playlist">
      {an ? (
        <iframe title="Spotify-Playlist Exclusive. e.V." src={`https://open.spotify.com/embed/playlist/${ID}?theme=0`} className="h-96 w-full rounded-xl border-0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" />
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => setAn(true)}>Player laden</Button>
          <a className="text-primary underline" href={`https://open.spotify.com/playlist/${ID}`} target="_blank" rel="noopener noreferrer">In Spotify öffnen</a>
          <small className="w-full text-muted">Beim Laden des Players werden Daten an Spotify übertragen.</small>
        </div>
      )}
    </Card>
  );
}
