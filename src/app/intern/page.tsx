"use client";
import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAnsichtAlsMitglied } from "@/lib/ansicht";
import { db } from "@/lib/supabase";

type Konto = { ok: boolean; fehler?: string; name?: string; status?: "wartend" | "aktiv" | "gesperrt"; rolle?: "mitglied" | "admin"; titel?: string | null };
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
  const [meldung, setMeldung] = useState("");
  const alsMitglied = useAnsichtAlsMitglied();

  const laden = useCallback(async () => {
    const k = (await db.rpc("mein_konto")).data as Konto | null;
    setKonto(k);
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
      <h1 className="breit mb-6 text-4xl">{session ? "Mein Konto" : "Anmelden"}</h1>
      {meldung && <p role="alert" className="kante kante-s brand mb-4 p-3 font-semibold text-white">{meldung}</p>}
      {!session ? <Zugang setMeldung={setMeldung} /> : (
        <>
          <Card title={`Hallo${konto?.name ? ` ${konto.name}` : ""}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-muted">{session.user.email} · {konto?.status === "aktiv" ? (konto.titel || (konto.rolle === "admin" && !alsMitglied ? "Vorstand" : "Mitglied")) : konto?.status === "gesperrt" ? "gesperrt" : "wartet auf Freischaltung"}</span>
              <Button variant="outline" size="sm" onClick={() => { db.auth.signOut(); setKonto(null); setMeldung(""); }}>Abmelden</Button>
            </div>
          </Card>
          {konto?.status === "wartend" && <Wartend neuLaden={laden} setMeldung={setMeldung} />}
          {konto?.status === "gesperrt" && <Card title="Kein Zugang">Dieses Konto ist gesperrt. Bitte wende dich an den Vorstand.</Card>}
          {konto?.status === "aktiv" && (
            <Card title="Alles auf der Startseite">
              <p className="text-muted">Anwesenheit, Fotos, Sprüche und Vereinsunterlagen stehen jetzt direkt auf der Startseite.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button asChild size="sm"><Link href="/">Zur Startseite</Link></Button>
                <Button asChild size="sm" variant="outline"><Link href="/#praesentation">Präsentation zur Jahreshauptversammlung</Link></Button>
                <Button asChild size="sm" variant="outline"><Link href="/#unterlagen">Vereinsunterlagen</Link></Button>
              </div>
            </Card>
          )}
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
      const { data, error } = await db.auth.signUp({ email: f.email.trim(), password: f.passwort, options: { data: { spitzname: f.spitzname.trim(), voller_name: f.voller_name.trim() }, emailRedirectTo: location.href } });
      if (error) setMeldung(fehlerText(error.message));
      else if (!data.session) setHinweis("Fast geschafft: Bitte bestätige deine E-Mail-Adresse über den Link in der Mail. Danach schaltet der Vorstand dich frei.");
    }
    setLaeuft(false);
  }

  return (
    <Card title="Mitgliedskonto">
      <p className="mb-3 text-muted">Neu hier? Registriere dich. Nach der Freischaltung durch den Vorstand siehst du Infos und Dokumente wie die Satzung.</p>
      <div className="mb-3 flex gap-2" role="tablist">
        {([["login", "Anmelden"], ["neu", "Registrieren"]] as const).map(([k, l]) => (
          <Button key={k} role="tab" aria-selected={modus === k} size="sm" variant={modus === k ? "default" : "outline"} onClick={() => { setModus(k); setMeldung(""); setHinweis(""); }}>{l}</Button>
        ))}
      </div>
      {hinweis ? <p role="status" className="kante kante-s bg-foreground/[.05] p-3">{hinweis}</p> : (
        <form className="grid gap-2" onSubmit={senden}>
          {modus === "neu" && (
            <>
              <Input name="voller_name" autoComplete="name" placeholder="Vor- und Nachname" aria-describedby="name-hinweis" required maxLength={80} />
              <Input name="spitzname" autoComplete="nickname" placeholder="Spitzname" aria-describedby="name-hinweis" required maxLength={40} />
              <p id="name-hinweis" className="-mt-1 text-xs text-muted">Der Spitzname steht überall auf der Seite. Den vollen Namen sieht nur der Vorstand, um dich zu erkennen.</p>
            </>
          )}
          <Input name="email" type="email" autoComplete="email" placeholder="E-Mail" required />
          <Input name="passwort" type="password" autoComplete={modus === "neu" ? "new-password" : "current-password"} placeholder="Passwort (mind. 8 Zeichen)" minLength={8} required />
          {modus === "neu" && <Input name="passwort2" type="password" autoComplete="new-password" placeholder="Passwort wiederholen" minLength={8} required />}
          <Button disabled={laeuft} className="justify-self-start">{laeuft ? "Bitte warten …" : modus === "neu" ? "Registrieren" : "Anmelden"}</Button>
          <p className="text-xs text-muted">Was mit deinen Daten passiert, steht in der <Link className="underline underline-offset-2" href="/datenschutz">Datenschutzerklärung</Link>.</p>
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
