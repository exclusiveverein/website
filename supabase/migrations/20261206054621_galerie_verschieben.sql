-- Admins dürfen Galerie-Dateien verschieben (Storage move braucht UPDATE)
create policy "galerie verschieben" on storage.objects for update to authenticated
  using (bucket_id = 'galerie' and public.ist_mitglied(true))
  with check (bucket_id = 'galerie' and public.ist_mitglied(true));
