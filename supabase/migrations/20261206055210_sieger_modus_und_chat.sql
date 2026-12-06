-- Ewige Sieger: Turnierform (Gruppen- oder Soloturnier)
alter table public.sieger add column if not exists modus text check (modus in ('gruppe','solo'));

create or replace function public.sieger_setzen(d jsonb)
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
begin
  if not public.ist_mitglied(true) then return jsonb_build_object('ok',false,'fehler','Nur für Admins'); end if;
  if d ? 'loeschen' then
    delete from public.sieger where id = (d->>'loeschen')::uuid;
  else
    if coalesce(trim(d->>'wettbewerb'),'') = '' or coalesce(trim(d->>'sieger'),'') = '' or (d->>'datum') is null then
      return jsonb_build_object('ok',false,'fehler','Wettbewerb, Datum und Sieger ausfüllen'); end if;
    insert into public.sieger (wettbewerb, datum, treffen, sieger, modus)
    values (left(trim(d->>'wettbewerb'),40), (d->>'datum')::date, left(trim(coalesce(d->>'treffen','')),60), left(trim(d->>'sieger'),80),
            nullif(d->>'modus',''));
  end if;
  return jsonb_build_object('ok',true);
exception when others then return jsonb_build_object('ok',false,'fehler',sqlerrm);
end $function$;

-- Interner Chat nur für freigeschaltete Mitglieder
create table if not exists privat.chat (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  text text not null check (char_length(text) between 1 and 2000),
  zeit timestamptz not null default now()
);
alter table privat.chat enable row level security;

create or replace function privat.chat_json(c privat.chat) returns jsonb language sql stable security definer set search_path to ''
as $$ select jsonb_build_object('id',c.id,'text',c.text,'zeit',c.zeit,'von',c.user_id,
  'name',coalesce((select nullif(m.name,'') from privat.mitglieder m where m.user_id = c.user_id),'Mitglied')) $$;

create or replace function public.chat_laden(vor bigint default null)
 returns jsonb language plpgsql security definer set search_path to ''
as $$
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  return jsonb_build_object('ok',true,'ich',auth.uid(),'admin',public.ist_mitglied(true),'liste',coalesce((
    select jsonb_agg(privat.chat_json(c) order by c.id) from (
      select * from privat.chat x where chat_laden.vor is null or x.id < chat_laden.vor order by x.id desc limit 50) c),'[]'::jsonb));
end $$;

create or replace function public.chat_senden(text text)
 returns jsonb language plpgsql security definer set search_path to ''
as $$
declare t text := trim(chat_senden.text);
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  if t = '' then return jsonb_build_object('ok',false,'fehler','Nachricht ist leer'); end if;
  if char_length(t) > 2000 then return jsonb_build_object('ok',false,'fehler','Höchstens 2000 Zeichen'); end if;
  if (select count(*) from privat.chat c where c.user_id = auth.uid() and c.zeit > now() - interval '1 minute') >= 20 then
    return jsonb_build_object('ok',false,'fehler','Zu viele Nachrichten, kurz warten'); end if;
  insert into privat.chat (user_id, text) values (auth.uid(), t);
  return jsonb_build_object('ok',true);
end $$;

create or replace function public.chat_loeschen(id bigint)
 returns jsonb language plpgsql security definer set search_path to ''
as $$
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  delete from privat.chat c where c.id = chat_loeschen.id and (c.user_id = auth.uid() or public.ist_mitglied(true));
  return jsonb_build_object('ok',found);
end $$;

-- Live-Verteilung über privaten Realtime-Kanal, nur aus der Datenbank gesendet
create or replace function privat.chat_senden_live() returns trigger language plpgsql security definer set search_path to ''
as $$
begin
  if tg_op = 'INSERT' then perform realtime.send(privat.chat_json(new), 'neu', 'mitglieder-chat', true);
  else perform realtime.send(jsonb_build_object('id',old.id), 'weg', 'mitglieder-chat', true); end if;
  return null;
end $$;
drop trigger if exists chat_live on privat.chat;
create trigger chat_live after insert or delete on privat.chat for each row execute function privat.chat_senden_live();

drop policy if exists "chat lesen" on realtime.messages;
create policy "chat lesen" on realtime.messages for select to authenticated
  using (realtime.topic() = 'mitglieder-chat' and extension = 'broadcast' and public.ist_mitglied());

revoke all on function public.chat_laden(bigint), public.chat_senden(text), public.chat_loeschen(bigint) from public, anon;
grant execute on function public.chat_laden(bigint), public.chat_senden(text), public.chat_loeschen(bigint) to authenticated;
revoke all on function privat.chat_json(privat.chat), privat.chat_senden_live() from public, anon, authenticated;
