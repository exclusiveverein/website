-- Pruefung fuer Policies (authenticated hat keinen Zugriff auf Schema privat)
create function public.ist_mitglied(admin boolean default false) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from privat.mitglieder m where m.user_id = auth.uid() and m.status = 'aktiv' and (not admin or m.rolle = 'admin'))
$$;
revoke all on function public.ist_mitglied(boolean) from public, anon;
grant execute on function public.ist_mitglied(boolean) to authenticated;

-- Galerie: privater Bucket, sehen nur freigeschaltete Mitglieder, hochladen und loeschen nur Admins
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('galerie', 'galerie', false, 10485760, array['image/jpeg','image/png','image/webp','image/heic']);
create policy "galerie lesen" on storage.objects for select to authenticated using (bucket_id = 'galerie' and public.ist_mitglied());
create policy "galerie hochladen" on storage.objects for insert to authenticated with check (bucket_id = 'galerie' and public.ist_mitglied(true));
create policy "galerie loeschen" on storage.objects for delete to authenticated using (bucket_id = 'galerie' and public.ist_mitglied(true));

-- Wer ist online: privater Realtime-Kanal nur fuer freigeschaltete Mitglieder
create policy "online lesen" on realtime.messages for select to authenticated
  using (realtime.topic() = 'mitglieder-online' and extension = 'presence' and public.ist_mitglied());
create policy "online senden" on realtime.messages for insert to authenticated
  with check (realtime.topic() = 'mitglieder-online' and extension = 'presence' and public.ist_mitglied());
