-- Beste Sprüche im Mitgliederbereich mit Up- und Downvotes
create table if not exists privat.sprueche (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  text text not null check (char_length(text) between 1 and 500),
  urheber text check (char_length(urheber) <= 60),
  zeit timestamptz not null default now()
);
create table if not exists privat.spruch_stimmen (
  spruch_id bigint not null references privat.sprueche(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  wert smallint not null check (wert in (-1, 1)),
  primary key (spruch_id, user_id)
);
alter table privat.sprueche enable row level security;
alter table privat.spruch_stimmen enable row level security;

create or replace function public.sprueche_laden()
 returns jsonb language plpgsql stable security definer set search_path to ''
as $$
declare ich uuid := auth.uid();
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  return jsonb_build_object('ok',true,'admin',public.ist_mitglied(true),'liste',coalesce((
    select jsonb_agg(jsonb_build_object(
      'id',s.id,'text',s.text,'urheber',s.urheber,'zeit',s.zeit,'eigen',s.user_id = ich,
      'von',coalesce((select nullif(m.name,'') from privat.mitglieder m where m.user_id = s.user_id),'Mitglied'),
      'punkte',coalesce((select sum(v.wert) from privat.spruch_stimmen v where v.spruch_id = s.id),0),
      'meine',(select v.wert from privat.spruch_stimmen v where v.spruch_id = s.id and v.user_id = ich),
      'hoch',coalesce((select jsonb_agg(coalesce(nullif(m.name,''),'Mitglied') order by m.name) from privat.spruch_stimmen v left join privat.mitglieder m on m.user_id = v.user_id where v.spruch_id = s.id and v.wert = 1),'[]'),
      'runter',coalesce((select jsonb_agg(coalesce(nullif(m.name,''),'Mitglied') order by m.name) from privat.spruch_stimmen v left join privat.mitglieder m on m.user_id = v.user_id where v.spruch_id = s.id and v.wert = -1),'[]')
    ) order by s.zeit desc) from privat.sprueche s),'[]'::jsonb));
end $$;

create or replace function public.spruch_aktion(was text, d jsonb)
 returns jsonb language plpgsql security definer set search_path to ''
as $$
declare ich uuid := auth.uid(); w smallint;
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  case was
  when 'neu' then
    if coalesce(trim(d->>'text'),'') = '' then return jsonb_build_object('ok',false,'fehler','Spruch ist leer'); end if;
    if (select count(*) from privat.sprueche s where s.user_id = ich and s.zeit > now() - interval '1 minute') >= 5 then
      return jsonb_build_object('ok',false,'fehler','Bitte kurz warten'); end if;
    insert into privat.sprueche(user_id, text, urheber) values (ich, left(trim(d->>'text'),500), nullif(left(trim(coalesce(d->>'urheber','')),60),''));
  when 'stimme' then
    w := (d->>'wert')::smallint;
    if w not in (-1, 1) then return jsonb_build_object('ok',false,'fehler','Ungültige Stimme'); end if;
    if exists (select 1 from privat.spruch_stimmen v where v.spruch_id = (d->>'id')::bigint and v.user_id = ich and v.wert = w) then
      delete from privat.spruch_stimmen v where v.spruch_id = (d->>'id')::bigint and v.user_id = ich;
    else
      insert into privat.spruch_stimmen(spruch_id, user_id, wert) values ((d->>'id')::bigint, ich, w)
      on conflict (spruch_id, user_id) do update set wert = excluded.wert;
    end if;
  when 'loeschen' then
    delete from privat.sprueche s where s.id = (d->>'id')::bigint and (s.user_id = ich or public.ist_mitglied(true));
  else return jsonb_build_object('ok',false,'fehler','Unbekannte Aktion');
  end case;
  return jsonb_build_object('ok',true);
exception when others then return jsonb_build_object('ok',false,'fehler',sqlerrm);
end $$;

revoke all on function public.sprueche_laden(), public.spruch_aktion(text, jsonb) from public, anon;
grant execute on function public.sprueche_laden(), public.spruch_aktion(text, jsonb) to authenticated;
