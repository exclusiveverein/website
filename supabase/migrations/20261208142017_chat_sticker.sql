-- Eigene Chat-Sticker: Ordner galerie/sticker. Alle freigeschalteten Mitglieder dürfen Sticker anlegen,
-- löschen darf, wer ihn angelegt hat (der Vorstand über die Policy "galerie loeschen"). Lesen über "galerie lesen".
create policy "sticker hochladen" on storage.objects for insert to authenticated
  with check (bucket_id = 'galerie' and (storage.foldername(name))[1] = 'sticker' and public.ist_mitglied());
create policy "sticker loeschen" on storage.objects for delete to authenticated
  using (bucket_id = 'galerie' and (storage.foldername(name))[1] = 'sticker' and public.ist_mitglied() and owner_id = (select auth.uid())::text);
