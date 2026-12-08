"use client";
import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { useRouter } from "next/navigation";
import { Galerie } from "@/components/galerie";
import { Anwesenheit } from "@/components/anwesenheit";
import { Gruppenbilder } from "@/components/gruppenbilder";
import { Sprueche } from "@/components/sprueche";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAnsichtAlsMitglied } from "@/lib/ansicht";
import { db } from "@/lib/supabase";

type Konto = { ok: boolean; fehler?: string; name?: string; status?: "wartend" | "aktiv" | "gesperrt"; rolle?: "mitglied" | "admin"; titel?: string | null };
type Inhalt = { ok: boolean; fehler?: string; text?: string; schluessel?: string; liste?: { datei: string; titel: string; gruppe?: string }[]; teamspeak?: { adresse?: string; passwort?: string } | null };
type Mitglied = { id: string; name: string; email: string; status: string; rolle: string; seit: string };
type Antwort = { ok: boolean; fehler?: string; liste?: Mitglied[] };

const fehlerText = (m: string) =>
  /invalid login/i.test(m) ? "E-Mail oder Passwort falsch"
  : /already registered/i.test(m) ? "Diese E-Mail ist schon registriert"
  : /email not confirmed/i.test(m) ? "Bitte zuerst den Link in der Bestätigungs-Mail anklicken"
  : /password/i.test(m) ? "Das Passwort muss mindestens 8 Zeichen haben"
  : /rate limit/i.test(m) ? "Zu viele Versuche. Bitte später erneut versuchen."
  : m;

export default function Intern() {
  const [session, setSession] = useState<Session | null>(null);
  const [bereit, setBereit] = useState(false);
  const [konto, setKonto] = useState<Konto | null>(null);
  const [inhalt, setInhalt] = useState<Inhalt | null>(null);
  const [meldung, setMeldung] = useState("");
  const alsMitglied = useAnsichtAlsMitglied();

  const laden = useCallback(async () => {
    const k = (await db.rpc("mein_konto")).data as Konto | null;
    setKonto(k);
    setInhalt(k?.status === "aktiv" ? ((await db.rpc("mitglieder_inhalt")).data as Inhalt | null) : null);
  }, []);

  useEffect(() => {
    db.auth.getSession().then(({ data }) => { setSession(data.session); setBereit(true); });
    const { data } = db.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) return;
    const t = setTimeout(laden, 0);
    return () => clearTimeout(t);
  }, [session, laden]);

  if (!bereit) return <p className="py-16 text-center text-muted">Lädt …</p>;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="breit mb-6 text-4xl">Mitglieder</h1>
      {meldung && <p role="alert" className="kante kante-s brand mb-4 p-3 font-semibold text-white">{meldung}</p>}
      {!session ? <Zugang setMeldung={setMeldung} /> : (
        <>
          <Card title={`Hallo${konto?.name ? ` ${konto.name}` : ""}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-muted">{session.user.email} · {konto?.status === "aktiv" ? (konto.titel || (konto.rolle === "admin" && !alsMitglied ? "Vorstand" : "Mitglied")) : konto?.status === "gesperrt" ? "gesperrt" : "wartet auf Freischaltung"}</span>
              <Button variant="outline" size="sm" onClick={() => { db.auth.signOut(); setKonto(null); setInhalt(null); setMeldung(""); }}>Abmelden</Button>
            </div>
          </Card>
          {konto?.status === "wartend" && <Wartend neuLaden={laden} setMeldung={setMeldung} />}
          {konto?.status === "gesperrt" && <Card title="Kein Zugang">Dieses Konto ist gesperrt. Bitte wende dich an den Vorstand.</Card>}
          {inhalt?.ok && <Bereich inhalt={inhalt} setMeldung={setMeldung} />}
          {inhalt?.ok && <Anwesenheit />}
          {inhalt?.ok && <Sprueche admin={konto?.rolle === "admin" && !alsMitglied} />}
          {inhalt?.ok && <Gruppenbilder admin={konto?.rolle === "admin" && !alsMitglied} />}
          {inhalt?.ok && <Galerie admin={konto?.rolle === "admin" && !alsMitglied} />}
        </>
      )}
    </div>
  );
}

function Zugang({ setMeldung }: { setMeldung: (m: string) => void }) {
  const router = useRouter();
  const [modus, setModus] = useState<"login" | "neu">("login");
  const [laeuft, setLaeuft] = useState(false);
  const [hinweis, setHinweis] = useState("");

  async function senden(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setLaeuft(true); setMeldung(""); setHinweis("");
    if (modus === "login") {
      const { error } = await db.auth.signInWithPassword({ email: f.email.trim(), password: f.passwort });
      if (error) setMeldung(fehlerText(error.message));
      else if (((await db.rpc("mein_konto")).data as Konto | null)?.status === "aktiv") return router.push("/");
    } else {
      if (f.passwort !== f.passwort2) { setLaeuft(false); return setMeldung("Die Passwörter stimmen nicht überein"); }
      const { data, error } = await db.auth.signUp({ email: f.email.trim(), password: f.passwort, options: { data: { name: f.name.trim() }, emailRedirectTo: location.href } });
      if (error) setMeldung(fehlerText(error.message));
      else if (!data.session) setHinweis("Fast geschafft: Bitte bestätige deine E-Mail-Adresse über den Link in der Mail. Danach schaltet der Vorstand dich frei.");
    }
    setLaeuft(false);
  }

  return (
    <Card title="Mitgliederbereich">
      <p className="mb-3 text-muted">Neu hier? Registriere dich. Nach der Freischaltung durch den Vorstand siehst du Infos und Dokumente wie die Satzung.</p>
      <div className="mb-3 flex gap-2" role="tablist">
        {([["login", "Anmelden"], ["neu", "Registrieren"]] as const).map(([k, l]) => (
          <Button key={k} role="tab" aria-selected={modus === k} size="sm" variant={modus === k ? "default" : "outline"} onClick={() => { setModus(k); setMeldung(""); setHinweis(""); }}>{l}</Button>
        ))}
      </div>
      {hinweis ? <p role="status" className="kante kante-s bg-foreground/[.05] p-3">{hinweis}</p> : (
        <form className="grid gap-2" onSubmit={senden}>
          {modus === "neu" && <Input name="name" autoComplete="name" placeholder="Vor- und Nachname" required maxLength={60} />}
          <Input name="email" type="email" autoComplete="email" placeholder="E-Mail" required />
          <Input name="passwort" type="password" autoComplete={modus === "neu" ? "new-password" : "current-password"} placeholder="Passwort (mind. 8 Zeichen)" minLength={8} required />
          {modus === "neu" && <Input name="passwort2" type="password" autoComplete="new-password" placeholder="Passwort wiederholen" minLength={8} required />}
          <Button disabled={laeuft} className="justify-self-start">{laeuft ? "Bitte warten …" : modus === "neu" ? "Registrieren" : "Anmelden"}</Button>
        </form>
      )}
    </Card>
  );
}

function Wartend({ neuLaden, setMeldung }: { neuLaden: () => void; setMeldung: (m: string) => void }) {
  const [pin, setPin] = useState("");
  return (
    <Card title="Wartet auf Freischaltung">
      <p>Danke für deine Registrierung. Der Vorstand prüft sie und schaltet dich frei.</p>
      <Button variant="outline" size="sm" className="mt-2" onClick={neuLaden}>Status prüfen</Button>
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer text-muted">Vorstand: mit Leitungs-PIN als Admin freischalten</summary>
        <form className="mt-2 flex flex-wrap gap-2" onSubmit={async (e) => {
          e.preventDefault();
          const r = (await db.rpc("admin_mit_pin", { pin: pin.trim() })).data as Antwort | null;
          if (r?.ok) { setPin(""); setMeldung(""); neuLaden(); } else setMeldung(r?.fehler ?? "Verbindungsfehler");
        }}>
          <Input type="password" inputMode="numeric" placeholder="PIN" value={pin} onChange={(e) => setPin(e.target.value)} required />
          <Button size="sm">Freischalten</Button>
        </form>
      </details>
    </Card>
  );
}

function Bereich({ inhalt, setMeldung }: { inhalt: Inhalt; setMeldung: (m: string) => void }) {
  const [laedt, setLaedt] = useState("");

  async function oeffnen(datei: string, titel: string) {
    if (!inhalt.schluessel) return;
    setLaedt(datei);
    try {
      const roh = new Uint8Array(await (await fetch(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/dokumente/${datei}`)).arrayBuffer());
      const hex = inhalt.schluessel.match(/../g)!.map((h) => parseInt(h, 16));
      const key = await crypto.subtle.importKey("raw", new Uint8Array(hex), "AES-GCM", false, ["decrypt"]);
      const pdf = await crypto.subtle.decrypt({ name: "AES-GCM", iv: roh.slice(0, 12) }, key, roh.slice(12));
      const pptx = datei.endsWith("-pptx.bin");
      const url = URL.createObjectURL(new Blob([pdf], { type: pptx ? "application/vnd.openxmlformats-officedocument.presentationml.presentation" : "application/pdf" }));
      const name = titel.replace(/\s*\(.*\)\s*$/, "");
      Object.assign(document.createElement("a"), { href: url, download: `${name} Exclusive eV.${pptx ? "pptx" : "pdf"}` }).click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      setMeldung("Dokument konnte nicht geöffnet werden");
    }
    setLaedt("");
  }

  return (
    <>
      {inhalt.text?.trim() && (
        <Card title="Aktuelles">
          <p className="whitespace-pre-wrap">{inhalt.text}</p>
        </Card>
      )}
      {inhalt.teamspeak?.adresse && <Teamspeak adresse={inhalt.teamspeak.adresse} passwort={inhalt.teamspeak.passwort} />}
      {[...new Set((inhalt.liste ?? []).map((d) => d.gruppe ?? "Dokumente"))].map((g) => (
        <Card key={g} title={g}>
          <ul>
            {(inhalt.liste ?? []).filter((d) => (d.gruppe ?? "Dokumente") === g).map((d) => {
              const typ = d.titel.match(/\((.*)\)$/)?.[1] ?? "PDF";
              return (
                <li key={d.datei} className="flex items-center justify-between gap-3 border-b border-border py-2">
                  <span>{d.titel.replace(/\s*\(.*\)$/, "")} <small className="text-muted">{typ}</small></span>
                  <Button variant="outline" size="sm" disabled={laedt === d.datei} onClick={() => oeffnen(d.datei, d.titel)}>{laedt === d.datei ? "Lädt …" : "Herunterladen"}</Button>
                </li>
              );
            })}
          </ul>
        </Card>
      ))}
    </>
  );
}

function Teamspeak({ adresse, passwort }: { adresse: string; passwort?: string }) {
  const [kopiert, setKopiert] = useState("");
  const kopieren = async (was: string, wert: string) => { try { await navigator.clipboard.writeText(wert); setKopiert(was); setTimeout(() => setKopiert(""), 2000); } catch { /* Zwischenablage nicht verfügbar */ } };
  const zeile = "flex flex-wrap items-center justify-between gap-2 border-b border-border py-2";
  return (
    <Card title="TeamSpeak 3">
      <p className="mb-2 text-muted">Unser Sprachserver für Abende ohne Treffen.</p>
      <div className={zeile}>
        <span><small className="block text-muted">Adresse</small><b className="break-all">{adresse}</b></span>
        <span className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => kopieren("adresse", adresse)}>{kopiert === "adresse" ? "Kopiert" : "Kopieren"}</Button>
          <Button asChild size="sm"><a href={`ts3server://${adresse}${passwort ? `?password=${encodeURIComponent(passwort)}` : ""}`}>Verbinden</a></Button>
        </span>
      </div>
      {passwort && (
        <div className={zeile}>
          <span><small className="block text-muted">Passwort</small><b>{passwort}</b></span>
          <Button size="sm" variant="outline" onClick={() => kopieren("passwort", passwort)}>{kopiert === "passwort" ? "Kopiert" : "Kopieren"}</Button>
        </div>
      )}
      <p className="mt-2 text-xs text-muted">„Verbinden“ öffnet TeamSpeak 3, wenn es installiert ist.</p>
    </Card>
  );
}
