-- Werwolf: Spielleitung und Beamer tauschen den öffentlichen Spielstand über private Broadcast-Kanäle „werwolf:<raum>“ aus.
-- Nur freigeschaltete Mitglieder. Rollen gehen nie über den Kanal (bleiben auf dem Gerät der Spielleitung).
create policy "werwolf lesen" on realtime.messages for select to authenticated
  using (realtime.topic() like 'werwolf:%' and extension = 'broadcast' and public.ist_mitglied());
create policy "werwolf senden" on realtime.messages for insert to authenticated
  with check (realtime.topic() like 'werwolf:%' and extension = 'broadcast' and public.ist_mitglied());
