import { Card } from "@/components/ui/card";

export default function Impressum() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="breit mb-6 text-4xl">Impressum</h1>
      <Card title="Impressum">
        <p>Exclusive. e.V. (Sitz: Köln)<br />Sebastianstraße 162<br />50735 Köln</p>
        <p className="mt-3">Vertreten durch den Vorstand: Michi Ries<br />Registergericht: Amtsgericht Köln<br />Registernummer: VR 21418<br />E-Mail: <a className="text-primary underline underline-offset-4" href="mailto:exclusive.verein@gmail.com">exclusive.verein@gmail.com</a></p>
      </Card>
      <Card title="Datenschutz (Entwurf)"><p>Verantwortlich ist der oben genannte Verein. Die Seite wird über GitHub Pages bereitgestellt. Turnier und Mitgliederbereich nutzen Supabase (Datenbank in Frankfurt). Für ein Mitgliederkonto speichern wir Name, E-Mail-Adresse und ein verschlüsseltes Passwort; die Anmeldung bleibt im Browser gespeichert, bis man sich abmeldet. Angemeldete Mitglieder sehen, wer gerade auf der Seite ist. Fotos der Galerie sind nur für freigeschaltete Mitglieder sichtbar. Dabei werden technisch nötige Daten wie die IP-Adresse übertragen. Beim Turnier eingetragene Team- und Spielernamen, Ergebnisse und deren Änderungsverlauf sowie die Siegerlisten sind öffentlich sichtbar. Auf jeder Seite ist ein Spotify-Player eingebunden; beim Laden werden Daten wie die IP-Adresse an Spotify übertragen, es gelten die Datenschutzbestimmungen von Spotify. Der Instagram-Link führt zu Instagram. Auskunft oder Löschung: per E-Mail an uns.</p></Card>
    </div>
  );
}
