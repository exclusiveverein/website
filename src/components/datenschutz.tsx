import { Card } from "@/components/ui/card";

const ABSCHNITTE: [string, React.ReactNode][] = [
  ["1. Verantwortlicher", <>Exclusive. e.V., Köln, vertreten durch den Vorstand. E-Mail: exclusive.verein@gmail.com. Einen Datenschutzbeauftragten haben wir nicht benannt, da wir dazu nicht verpflichtet sind.</>],
  ["2. Hosting der Webseite (GitHub Pages)", <>Die Seite wird über GitHub Pages der GitHub Inc., 88 Colin P Kelly Jr St, San Francisco, CA 94107, USA, ausgeliefert. Beim Aufruf verarbeitet GitHub technisch notwendige Daten, insbesondere deine IP-Adresse, Datum und Uhrzeit sowie Browserangaben, und speichert sie in Server-Logs, um die Seite sicher auszuliefern. Rechtsgrundlage ist unser berechtigtes Interesse an einer funktionierenden Webseite (Art. 6 Abs. 1 lit. f DSGVO). Dabei können Daten in die USA übermittelt werden; die Übermittlung stützt sich auf das EU-US Data Privacy Framework bzw. EU-Standardvertragsklauseln. Details: <a className="underline" href="https://docs.github.com/de/site-policy/privacy-policies/github-general-privacy-statement" target="_blank" rel="noopener noreferrer">Datenschutzerklärung von GitHub</a>.</>],
  ["3. Datenbank und Anmeldung (Supabase)", <>Für die Turniere, den Mitgliederbereich und die Galerie nutzen wir Supabase (Supabase Inc., USA) als Auftragsverarbeiter nach Art. 28 DSGVO. Die Datenbank liegt in einem Rechenzentrum in Frankfurt am Main. Beim Aufruf dieser Funktionen wird deine IP-Adresse an Supabase übertragen. Eine Übermittlung in die USA ist nicht ausgeschlossen und erfolgt auf Grundlage von EU-Standardvertragsklauseln. Registriert sich jemand neu, schicken wir dem Vorstand eine E-Mail mit Name und E-Mail-Adresse über den Versanddienst Resend (Resend Inc., USA), ebenfalls auf Grundlage von EU-Standardvertragsklauseln.</>],
  ["4. Turniere", <>Bei der Auslosung eingetragene Namen, Teamnamen, Ergebnisse, der Änderungsverlauf und die Siegerlisten sind nur für freigeschaltete Mitglieder sichtbar. Wir tragen dort Namen bzw. Spitznamen nur mit Einverständnis der Teilnehmenden ein (Art. 6 Abs. 1 lit. a DSGVO). Wer nicht mehr genannt werden möchte, meldet sich per E-Mail; wir löschen oder ändern den Eintrag dann.</>],
  ["5. Mitgliederkonto und Galerie", <>Für ein Mitgliederkonto speichern wir Name, E-Mail-Adresse und ein verschlüsselt gespeichertes Passwort sowie den Freischaltungsstatus. Das dient der Durchführung der Mitgliedschaft (Art. 6 Abs. 1 lit. b DSGVO). Angemeldete, freigeschaltete Mitglieder sehen, wer gerade auf der Seite ist. Dokumente und Fotos der Galerie sind nur für freigeschaltete Mitglieder abrufbar. Chatnachrichten, Kommentare und Reaktionen zu Fotos speichern wir mit deinem Namen und der Uhrzeit; sie sind nur für freigeschaltete Mitglieder sichtbar und können von dir gelöscht werden. Eigene Chat-Sticker (aus einem Foto oder Text erstellt) liegen im selben geschützten Speicher wie die Galerie und lassen sich von dir wieder löschen. Bei der Registrierung fragen wir Vor- und Nachnamen und einen Spitznamen ab; angezeigt wird nur der Spitzname, den vollen Namen sieht nur der Vorstand zur Prüfung. Änderungen über die Seite (z. B. Anwesenheit, Sprüche, Fotos, Turniere, Freischaltungen) protokollieren wir mit Zeit und Spitznamen in einem Änderungsprotokoll, das nur der Vorstand einsehen kann. Das Konto wird gelöscht, wenn du es verlangst oder die Mitgliedschaft endet.</>],
  ["6. Speicher im Browser", <>Für die Anmeldung und die Rekorde der Minispiele legen wir Einträge im lokalen Speicher deines Browsers ab. Sie sind für die von dir gewünschten Funktionen unbedingt erforderlich (§ 25 Abs. 2 Nr. 2 TDDDG) und werden nicht an uns übertragen. Du kannst sie jederzeit in deinem Browser löschen. Wir setzen keine Analyse- oder Werbe-Cookies ein.</>],
  ["7. Spotify-Player", <>Auf jeder Seite ist ein Player der Spotify AB, Regeringsgatan 19, 111 53 Stockholm, Schweden, eingebunden, um unsere Playlist zu zeigen. Beim Laden der Seite werden Daten wie deine IP-Adresse, Datum und Uhrzeit sowie Browserangaben an Spotify übertragen, und Spotify kann Cookies oder ähnliche Techniken auf deinem Gerät nutzen. Auf diese Verarbeitung haben wir keinen Einfluss. Wenn du das nicht möchtest, kannst du Cookies von Drittanbietern in deinem Browser blockieren. Details: <a className="underline" href="https://www.spotify.com/de/legal/privacy-policy/" target="_blank" rel="noopener noreferrer">Datenschutzerklärung von Spotify</a>.</>],
  ["8. Instagram und E-Mail", <>Auf Instagram verweisen wir nur mit einem einfachen Link; Daten werden erst übertragen, wenn du ihn anklickst. Schreibst du uns eine E-Mail, verarbeiten wir deine Angaben, um die Anfrage zu beantworten (Art. 6 Abs. 1 lit. b bzw. f DSGVO).</>],
  ["9. Deine Rechte", <>Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit sowie Widerspruch gegen Verarbeitungen auf Grundlage berechtigter Interessen (Art. 15 bis 21 DSGVO). Eine Einwilligung kannst du jederzeit mit Wirkung für die Zukunft widerrufen. Schreib dazu an exclusive.verein@gmail.com. Außerdem kannst du dich bei einer Aufsichtsbehörde beschweren, zum Beispiel bei der Landesbeauftragten für Datenschutz und Informationsfreiheit Nordrhein-Westfalen.</>],
];

export function Datenschutz() {
  return (
    <Card id="datenschutz" title="Datenschutzerklärung">
      <div className="grid gap-4">
        {ABSCHNITTE.map(([t, inhalt]) => (
          <section key={t}>
            <h3 className="font-semibold">{t}</h3>
            <p className="mt-1">{inhalt}</p>
          </section>
        ))}
        <p className="text-sm text-muted">Stand: Dezember 2026</p>
      </div>
    </Card>
  );
}
