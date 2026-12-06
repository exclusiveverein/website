"use client";
import Link from "next/link";
import { useState } from "react";
import { AdminExtras, MitgliederVerwaltung } from "@/components/admin-extras";
import { Card } from "@/components/ui/card";
import { useKonto } from "@/lib/use-konto";

export default function Verwaltung() {
  const { session, konto, bereit } = useKonto();
  const [meldung, setMeldung] = useState("");
  const admin = konto?.status === "aktiv" && konto.rolle === "admin";
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="breit mb-6 text-4xl">Verwaltung</h1>
      {meldung && <p role="alert" className="kante kante-s brand mb-4 p-3 font-semibold text-white">{meldung}</p>}
      {!bereit || (session && !konto) ? <p className="text-muted">Lädt …</p>
        : !admin ? <Card title="Nur für Admins"><p>Diese Seite sehen nur freigeschaltete Admins. <Link className="font-semibold text-primary underline underline-offset-4" href="/intern">Zum Mitgliederbereich</Link></p></Card>
        : <><MitgliederVerwaltung ich={session!.user.id} setMeldung={setMeldung} /><AdminExtras setMeldung={setMeldung} /></>}
    </div>
  );
}
