# Vereinswebsite Exclusive. e.V.

## Stack
Next.js 16 (App Router, statischer Export), TypeScript strict, Tailwind 4, shadcn/ui-Komponenten in `src/components/ui`, Supabase (Projekt `qiugzcfikbcsoqjrkhmi`, Frankfurt). Hosting: GitHub Pages per Workflow.

## Regeln
- Vor jedem Push: `npm run typecheck`, `npm run lint`, `npm run build`.
- Oberflächenänderungen vorher in der lokalen Vorschau (`npm run dev`) ansehen.
- Datenbankänderungen nur als Migration, Datei in `supabase/migrations/` ablegen, danach `src/lib/database.types.ts` aktualisieren.
- Kein Server-Code (statischer Export). Schreibzugriffe nur über RPC: `offen` (ohne PIN: auslosen, Ergebnisse, Teamnamen), `aktion` (Leitungs-PIN, im Frontend nicht mehr genutzt), Admin-RPCs `turnier_loeschen` und `sieger_setzen` und die Mitglieder-RPCs (`mein_konto`, `mitglieder_inhalt`, `mitglieder_liste`, `mitglied_setzen`, `mitglieder_text_speichern`, `admin_mit_pin`), die über Supabase Auth laufen. Neue Konten sind `wartend`, bis ein Admin sie freischaltet.
- Mitglieder-Dokumente liegen nur AES-GCM-verschlüsselt in `public/dokumente/`; der Schlüssel liegt ausschließlich in Supabase (`privat.config.dokument_schluessel`) und kommt über RPC `mitglieder_inhalt` nur für freigeschaltete Konten. Nie unverschlüsselte PDFs oder den Schlüssel committen.
- Galerie: privater Storage-Bucket `galerie` mit Ordnern (leere Ordner über Platzhalterdatei `.ordner`; lesen Mitglieder, schreiben Admins). Dokumente sind in `privat.dokumente` nach `gruppe` sortiert; Dateien mit Endung `-pptx.bin` werden als PowerPoint ausgeliefert. Gruppenbilder: je GT eine Datei `galerie/gruppenbilder/<jahr>-<nr>.<endung>` (Nummer = Position in `CHRONIK`), in der Galerie ausgeblendet. „Wer ist online“: privater Realtime-Kanal `mitglieder-online`, Policies über `public.ist_mitglied()`.
- Ausnahme: `public/downloads/` enthält bewusst öffentliche Dateien (Beitrittserklärung mit Vereinskonto für Neumitglieder).
- Das Repo ist öffentlich: keine Passwörter, PINs, Mitglieder-, Bank- oder Buchhaltungsdaten committen.
- Vereinsprojekt strikt privat halten, nichts aus beruflichen Projekten übernehmen.

## Aufbau
- One-Pager (`src/app/page.tsx`): Termine, Silvester 2026 als ein schwarzer Bereich mit Ablaufplan, Beerpong-Kurzstand (Link auf `/beerpong`, eigene Seite mit Turnier) und Bierwanderung (Kunstkarte, nicht maßstabsgetreu), Spiele und Regeln als eine Sektion mit Auswahl Flunkyball | Beerpong | Rage Cage (`src/components/spiele-regeln.tsx`, Anker `#regeln-<spiel>`), Ewige Sieger, Merch (`src/components/merch.tsx`, gezeichnete Ansichten mit Logo), Chronik (`src/lib/chronik.ts`), Über uns, Kontakt. Dazu `/intern` (Mitglieder) und `/impressum`. Kopfleiste: Logo führt zur Startseite, rechts immer der Reiter „Mitgliederbereich“, angemeldet zusätzlich Profilkreis mit Menü (Verwaltung für Admins, Abmelden). `/verwaltung`: Mitglieder, Turniere, Sieger, nur Admins. Turniere: Übersicht `/turniere` (nach GT, Formular „Neues Turnier“), eine Seite je Turnier `/turnier/?id=<uuid>` (`turnier-seite.tsx`), `/beerpong` leitet zum neuesten Beerpong-Turnier. `turniere.spiel` (beerpong/flunkyball) und `turniere.gt` (`<jahr>-<nr>`); Silvester = Beerpong, Camping und Herbst = Flunkyball. Flunkyball: Sieg als becher 1:0, dazu `straf_a/straf_b` (Strafbiere, weniger ist besser, Tiebreak nach Bilanz).
- Chronik als Deutschlandkarte (`src/components/orte-karte.tsx`, Umriss in `src/lib/deutschland.ts`, Koordinaten in `LAGE` in `src/lib/chronik.ts`; `null` = Lage unbekannt). Minispiele in `src/components/spiele/` (Fass anstechen auf der Startseite bei Kontakt, Becherwurf auf `/beerpong` und auf der 404-Seite), Easter Eggs in `src/components/easter-eggs.tsx` (Konami-Code, Wörter prost/flunky, „mortal“ öffnet das Mortal-Kombat-Fragespiel, „trichter“ den Dreier-Trichter, 5× Logo).
- Datenschutzerklärung in `src/components/datenschutz.tsx` (auf `/impressum`). Neue Dienste oder Datenflüsse dort ergänzen. Seitennavigation `src/components/seiten-nav.tsx` (Handy: Leiste unter der Kopfzeile, Desktop: Rauten rechts); Abschnitte als `Band` mit Trennlinie und abwechselndem Hintergrund.
- Spotify lädt direkt mit Hinweis auf Datenübertragung und Cookies (bewusste Entscheidung des Vereins, keine Einwilligungsabfrage).
- Fotos (Galerie und Gruppenbilder) haben Titel (Admins), Reaktionen und Kommentare: Tabellen `privat.foto_*`, RPCs `fotos_uebersicht`, `foto_details`, `foto_aktion` (beim Verschieben `umziehen`, beim Löschen `aufraeumen` aufrufen). Seitenleiste über Prop `seite` von `ZoomBild`.
- Interner Chat (`src/components/chat.tsx`, `ChatFenster` im Layout: einklappbares Fenster unten rechts auf jeder Seite, nur für freigeschaltete Mitglieder, Zähler für ungelesene Nachrichten): Tabelle `privat.chat`, RPCs `chat_laden`, `chat_senden`, `chat_loeschen`; live per Trigger `realtime.send` auf privaten Kanal `mitglieder-chat` (nur lesen für Mitglieder). Etwa jede 20. Nachricht (höchstens einmal pro Stunde) schreibt `chat_senden` eine Bot-Nachricht (`bot = true`, ohne `user_id`): „<Name>, kennst du eigentlich Mo…?“
- Beste Sprüche im Mitgliederbereich (`src/components/sprueche.tsx`): Tabellen `privat.sprueche`, `privat.spruch_stimmen`, RPCs `sprueche_laden`, `spruch_aktion` (neu, stimme ±1 als Umschalter, loeschen). Wer wie gewählt hat, steht im Tooltip.
- TeamSpeak-Zugang nur in `privat.config.teamspeak`, kommt über `mitglieder_inhalt`. Nie ins Repo schreiben.
- Gruppenbilder: alle freigeschalteten Mitglieder dürfen hochladen, ersetzen, löschen (Storage-Policies auf Ordner `gruppenbilder`). Angezeigt werden alle vergangenen GTs plus das nächste (Feld `gt` in `TERMINE`), nach Ende eines Treffens rückt das folgende automatisch nach.
- Admins heißen in der Oberfläche „Vorstand“. Optionaler Titel pro Mitglied (`privat.mitglieder.titel`, RPC `mitglied_titel`), angezeigt in Menü und Verwaltung (nicht im Chat). „Ansicht als Mitglied“ im Profilmenü (`src/lib/ansicht.ts`, nur im Tab, Rechte bleiben).
- Ewige Sieger: Admin wählt Treffen aus der Chronik, Spiel und Turnierform (`modus` gruppe/solo).
- Pausen: `privat.verteile` setzt keine Teams an einen Tisch, die in den zuletzt beendeten Spielen (so viele wie Tische, nach `spiele.fertig_um`) gespielt haben. Nur wenn sonst gar nichts läuft, wird davon abgewichen, damit das Turnier nicht stehen bleibt.
- Jede Änderung am Turnier schreibt `offen()` in `public.verlauf` (öffentlich lesbar). Der Vorstand kann Einträge bearbeiten oder löschen (RPC `verlauf_aktion`). Einträge haben `art`, `spiel_id`/`team_id` und `vorher`; Löschen eines Ergebnis- oder Namenseintrags nimmt die Änderung zurück (`privat.ergebnis_zuruecknehmen`: Folgespiele, K.-o.-Start und Status werden mit zurückgesetzt, nur der neueste Eintrag je Spiel/Team). Auslosung ist nicht löschbar.

## Design
- Schwarz, Weiß, Rot `#d40000`, Verlauf `#7a0006` → `#e30009`; Hell- und Dunkelmodus gleichwertig prüfen.
- Schrift Archivo (selbst gehostet über `@fontsource-variable/archivo`), Überschriften mit Klasse `breit` (wdth 125, 800).
- Form: abgeschrägte Ecken wie die Diagonalen im Logo (Klasse `kante`, klein `kante-s`), keine runden Karten.
- Fotos im Vollbild immer über `components/ui/zoom-bild.tsx` (Zoom per Tippen, Pinch, Mausrad, +/-).
- Bestätigungen über `components/ui/bestaetigen.tsx`, nie `confirm()`/`prompt()`. Laden, leere Zustände und Fehler gestalten.
- Zahlen in Tabellen rechtsbündig mit `tabular-nums`.
