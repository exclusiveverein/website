-- Partyspiele (Montagsmaler, Wer bin ich): privater Broadcast-Kanal „party:<spiel>:<raum>“, nur für freigeschaltete Mitglieder.
create policy "party lesen" on realtime.messages for select to authenticated
  using (realtime.topic() like 'party:%' and extension = 'broadcast' and public.ist_mitglied());
create policy "party senden" on realtime.messages for insert to authenticated
  with check (realtime.topic() like 'party:%' and extension = 'broadcast' and public.ist_mitglied());
