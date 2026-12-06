-- Optionaler Titel für Mitglieder, z. B. Vorstand oder Kassenwart
alter table privat.mitglieder add column if not exists titel text check (char_length(titel) <= 40);

create or replace function public.mein_konto()
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare m privat.mitglieder := privat.ich();
begin
  if m.user_id is null then return jsonb_build_object('ok',false,'fehler','Nicht angemeldet'); end if;
  return jsonb_build_object('ok',true,'name',m.name,'status',m.status,'rolle',m.rolle,'titel',m.titel);
end $function$;

create or replace function public.mitglieder_liste()
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare m privat.mitglieder := privat.ich();
begin
  if m.status is distinct from 'aktiv' or m.rolle <> 'admin' then return jsonb_build_object('ok',false,'fehler','Nur für Admins'); end if;
  return jsonb_build_object('ok',true,'liste',(select coalesce(jsonb_agg(jsonb_build_object(
      'id',x.user_id,'name',x.name,'email',u.email,'status',x.status,'rolle',x.rolle,'titel',x.titel,'seit',x.created_at)
      order by (x.status='wartend') desc, x.name),'[]')
    from privat.mitglieder x join auth.users u on u.id=x.user_id));
end $function$;

create or replace function public.mitglied_titel(ziel uuid, titel text)
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare m privat.mitglieder := privat.ich();
begin
  if m.status is distinct from 'aktiv' or m.rolle <> 'admin' then return jsonb_build_object('ok',false,'fehler','Nur für Admins'); end if;
  update privat.mitglieder x set titel = nullif(left(trim(coalesce(mitglied_titel.titel,'')),40),'') where x.user_id = ziel;
  if not found then return jsonb_build_object('ok',false,'fehler','Konto nicht gefunden'); end if;
  return jsonb_build_object('ok',true);
end $function$;
revoke all on function public.mitglied_titel(uuid, text) from public, anon;
grant execute on function public.mitglied_titel(uuid, text) to authenticated;

-- Titel auch im Chat mitschicken
create or replace function privat.chat_json(c privat.chat) returns jsonb language sql stable security definer set search_path to ''
as $$ select jsonb_build_object('id',c.id,'text',c.text,'zeit',c.zeit,'von',c.user_id,
  'name',coalesce((select nullif(m.name,'') from privat.mitglieder m where m.user_id = c.user_id),'Mitglied'),
  'titel',(select m.titel from privat.mitglieder m where m.user_id = c.user_id)) $$;
