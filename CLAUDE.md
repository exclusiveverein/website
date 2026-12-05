# Vereinswebsite Exclusive. e.V.

## Stack
Next.js 16 (App Router, statischer Export), TypeScript strict, Tailwind 4, shadcn/ui-Komponenten in `src/components/ui`, Supabase (Projekt `qiugzcfikbcsoqjrkhmi`, Frankfurt). Hosting: GitHub Pages per Workflow.

## Regeln
- Vor jedem Push: `npm run typecheck`, `npm run lint`, `npm run build`.
- Oberflächenänderungen vorher in der lokalen Vorschau (`npm run dev`) ansehen.
- Datenbankänderungen nur als Migration, Datei in `supabase/migrations/` ablegen, danach `src/lib/database.types.ts` aktualisieren.
- Kein Server-Code (statischer Export). Schreibzugriffe nur über RPC: `offen` (ohne PIN: auslosen, Ergebnisse, Teamnamen), `aktion` (Leitungs-PIN) und `intern`.
- Mitglieder-Dokumente liegen nur AES-GCM-verschlüsselt in `public/dokumente/`; der Schlüssel liegt ausschließlich in Supabase (`privat.config.dokument_schluessel`) und kommt über RPC `dokumente` nach Passwortprüfung. Nie unverschlüsselte PDFs oder den Schlüssel committen.
- Das Repo ist öffentlich: keine Passwörter, PINs, Mitglieder-, Bank- oder Buchhaltungsdaten committen.
- Vereinsprojekt strikt privat halten, nichts aus beruflichen Projekten übernehmen.

## Design
Schwarzer Kopf mit Logo, Rot `#d40000`, Verlauf `#7a0006` → `#e30009`, Hell- und Dunkelmodus.
