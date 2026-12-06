-- Gruppenbilder: alle freigeschalteten Mitglieder dürfen hochladen, ersetzen und löschen
create policy "gruppenbilder hochladen" on storage.objects for insert to authenticated
  with check (bucket_id = 'galerie' and (storage.foldername(name))[1] = 'gruppenbilder' and public.ist_mitglied());
create policy "gruppenbilder ersetzen" on storage.objects for update to authenticated
  using (bucket_id = 'galerie' and (storage.foldername(name))[1] = 'gruppenbilder' and public.ist_mitglied())
  with check (bucket_id = 'galerie' and (storage.foldername(name))[1] = 'gruppenbilder' and public.ist_mitglied());
create policy "gruppenbilder loeschen" on storage.objects for delete to authenticated
  using (bucket_id = 'galerie' and (storage.foldername(name))[1] = 'gruppenbilder' and public.ist_mitglied());

-- Umziehen und Aufräumen von Kommentaren/Reaktionen bei Gruppenbildern auch für Mitglieder
create or replace function public.foto_aktion(was text, d jsonb)
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare ich uuid := auth.uid(); admin boolean := public.ist_mitglied(true); p text := d->>'pfad';
  gruppenbild boolean := coalesce(d->>'pfad', d->>'alt', '') like 'gruppenbilder/_%' and coalesce(d->>'neu', 'gruppenbilder/x') like 'gruppenbilder/_%';
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok', false, 'fehler', 'Nur für Mitglieder'); end if;
  case was
  when 'reagieren' then
    if exists (select 1 from privat.foto_reaktionen r where r.pfad = p and r.user_id = ich and r.emoji = d->>'emoji') then
      delete from privat.foto_reaktionen r where r.pfad = p and r.user_id = ich and r.emoji = d->>'emoji';
    else
      insert into privat.foto_reaktionen(pfad, user_id, emoji) values (p, ich, d->>'emoji');
    end if;
  when 'kommentieren' then
    if coalesce(trim(d->>'text'), '') = '' then return jsonb_build_object('ok', false, 'fehler', 'Kommentar ist leer'); end if;
    if (select count(*) from privat.foto_kommentare k where k.user_id = ich and k.zeit > now() - interval '1 minute') >= 10 then
      return jsonb_build_object('ok', false, 'fehler', 'Bitte kurz warten'); end if;
    insert into privat.foto_kommentare(pfad, user_id, text) values (p, ich, left(trim(d->>'text'), 1000));
  when 'kommentar_loeschen' then
    delete from privat.foto_kommentare k where k.id = (d->>'id')::bigint and (k.user_id = ich or admin);
  when 'titel' then
    if not admin then return jsonb_build_object('ok', false, 'fehler', 'Titel setzen nur für Admins'); end if;
    if coalesce(trim(d->>'titel'), '') = '' then delete from privat.foto_titel t where t.pfad = p;
    else insert into privat.foto_titel(pfad, titel) values (p, left(trim(d->>'titel'), 120))
      on conflict (pfad) do update set titel = excluded.titel, geaendert = now(); end if;
  when 'umziehen' then
    if not (admin or gruppenbild) then return jsonb_build_object('ok', false, 'fehler', 'Nur für Admins'); end if;
    update privat.foto_titel t set pfad = (d->>'neu') || substr(t.pfad, length(d->>'alt') + 1) where t.pfad = d->>'alt' or t.pfad like (d->>'alt') || '/%';
    update privat.foto_kommentare k set pfad = (d->>'neu') || substr(k.pfad, length(d->>'alt') + 1) where k.pfad = d->>'alt' or k.pfad like (d->>'alt') || '/%';
    update privat.foto_reaktionen r set pfad = (d->>'neu') || substr(r.pfad, length(d->>'alt') + 1) where r.pfad = d->>'alt' or r.pfad like (d->>'alt') || '/%';
  when 'aufraeumen' then
    if not (admin or gruppenbild) then return jsonb_build_object('ok', false, 'fehler', 'Nur für Admins'); end if;
    delete from privat.foto_titel t where t.pfad = p or t.pfad like p || '/%';
    delete from privat.foto_kommentare k where k.pfad = p or k.pfad like p || '/%';
    delete from privat.foto_reaktionen r where r.pfad = p or r.pfad like p || '/%';
  else return jsonb_build_object('ok', false, 'fehler', 'Unbekannte Aktion');
  end case;
  return jsonb_build_object('ok', true);
exception when others then return jsonb_build_object('ok', false, 'fehler', sqlerrm);
end $function$;
