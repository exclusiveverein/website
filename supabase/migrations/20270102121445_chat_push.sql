-- Push-Benachrichtigungen für den Chat (Web Push). Die VAPID-Schlüssel erzeugt die Edge Function chat-push selbst
-- und legt sie in privat.config ab, der private Schlüssel verlässt Supabase nie. Abos ohne Log.
alter table privat.config add column if not exists push_geheimnis text;
alter table privat.config add column if not exists vapid_oeffentlich text;
alter table privat.config add column if not exists vapid_privat text;
update privat.config set push_geheimnis = encode(extensions.gen_random_bytes(24), 'hex') where push_geheimnis is null;

create table if not exists privat.push_abo (
  endpoint text primary key check (endpoint like 'https://%' and length(endpoint) < 1000),
  user_id uuid not null references auth.users(id) on delete cascade,
  p256dh text not null check (length(p256dh) between 60 and 120),
  auth text not null check (length(auth) between 16 and 40),
  art text not null default 'erwaehnt' check (art in ('alle', 'erwaehnt')),
  geraet text,
  erstellt timestamptz not null default now(),
  probe_zeit timestamptz
);
create index if not exists push_abo_user on privat.push_abo (user_id);
alter table privat.push_abo enable row level security;

-- Öffentlicher Schlüssel für pushManager.subscribe (nur Mitglieder)
create or replace function public.push_schluessel() returns jsonb language sql stable security definer set search_path to '' as $$
  select case when public.ist_mitglied()
    then jsonb_build_object('ok', true, 'schluessel', (select c.vapid_oeffentlich from privat.config c limit 1))
    else jsonb_build_object('ok', false, 'fehler', 'Nur für Mitglieder') end
$$;

-- Abo dieses Geräts anlegen oder ändern (art: alle | erwaehnt)
create or replace function public.push_abo(endpunkt text, p256dh_schluessel text, auth_geheim text, einstellung text, geraet_name text default null)
returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok', false, 'fehler', 'Nur für Mitglieder'); end if;
  if einstellung is null or einstellung not in ('alle', 'erwaehnt') then return jsonb_build_object('ok', false, 'fehler', 'Unbekannte Einstellung'); end if;
  if (select count(*) from privat.push_abo a where a.user_id = auth.uid() and a.endpoint <> endpunkt) >= 10 then
    return jsonb_build_object('ok', false, 'fehler', 'Höchstens 10 Geräte'); end if;
  insert into privat.push_abo as a (endpoint, user_id, p256dh, auth, art, geraet)
    values (endpunkt, auth.uid(), p256dh_schluessel, auth_geheim, einstellung, left(geraet_name, 60))
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, art = excluded.art, geraet = excluded.geraet;
  return jsonb_build_object('ok', true);
exception when check_violation then return jsonb_build_object('ok', false, 'fehler', 'Das Gerät hat ein ungültiges Abo geschickt');
end $$;

create or replace function public.push_abo_weg(endpunkt text) returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok', false, 'fehler', 'Nur für Mitglieder'); end if;
  delete from privat.push_abo a where a.endpoint = endpunkt and a.user_id = auth.uid();
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.push_stand(endpunkt text) returns jsonb language sql stable security definer set search_path to '' as $$
  select case when public.ist_mitglied()
    then jsonb_build_object('ok', true, 'art', (select a.art from privat.push_abo a where a.endpoint = endpunkt and a.user_id = auth.uid()))
    else jsonb_build_object('ok', false) end
$$;

-- Probe an das eigene Gerät (höchstens alle 15 Sekunden)
create or replace function public.push_probe(endpunkt text) returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok', false, 'fehler', 'Nur für Mitglieder'); end if;
  update privat.push_abo a set probe_zeit = now()
   where a.endpoint = endpunkt and a.user_id = auth.uid() and (a.probe_zeit is null or a.probe_zeit < now() - interval '15 seconds');
  if not found then return jsonb_build_object('ok', false, 'fehler', 'Erst einschalten oder kurz warten'); end if;
  perform net.http_post(url := 'https://qiugzcfikbcsoqjrkhmi.supabase.co/functions/v1/chat-push',
    headers := jsonb_build_object('Content-Type', 'application/json'),
    body := jsonb_build_object('geheimnis', (select c.push_geheimnis from privat.config c limit 1), 'probe', endpunkt));
  return jsonb_build_object('ok', true);
end $$;

-- Nur für die Edge Function (service_role + Geheimnis): Schlüssel holen bzw. einmalig ablegen
create or replace function public.push_vapid(geheimnis text) returns jsonb language sql stable security definer set search_path to '' as $$
  select case when geheimnis is not null and geheimnis = c.push_geheimnis
    then jsonb_build_object('ok', true, 'oeffentlich', c.vapid_oeffentlich, 'privat', c.vapid_privat)
    else jsonb_build_object('ok', false) end
  from privat.config c limit 1
$$;

create or replace function public.push_vapid_setzen(geheimnis text, oeffentlich_neu text, privat_neu text) returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if geheimnis is null or geheimnis is distinct from (select c.push_geheimnis from privat.config c limit 1) then return jsonb_build_object('ok', false); end if;
  update privat.config c set vapid_oeffentlich = oeffentlich_neu, vapid_privat = privat_neu where c.vapid_privat is null;
  return public.push_vapid(geheimnis);
end $$;

-- Wen die Nachricht erreicht: alle mit „alle“, dazu mit „erwaehnt“ nur bei @Name oder @alle. Nie den Absender, nie Bots.
create or replace function public.push_ziele(geheimnis text, chat_id bigint default null, probe_endpunkt text default null)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare n privat.chat; wer text; inhalt text;
begin
  if geheimnis is null or geheimnis is distinct from (select c.push_geheimnis from privat.config c limit 1) then return jsonb_build_object('ok', false); end if;
  if probe_endpunkt is not null then
    return jsonb_build_object('ok', true, 'titel', 'Exclusive. e.V.', 'text', 'Probe: So kommen Chat-Nachrichten auf diesem Gerät an.',
      'ziele', coalesce((select jsonb_agg(jsonb_build_object('endpoint', a.endpoint, 'p256dh', a.p256dh, 'auth', a.auth))
        from privat.push_abo a where a.endpoint = probe_endpunkt), '[]'::jsonb));
  end if;
  select * into n from privat.chat x where x.id = chat_id;
  if n.id is null or n.bot or n.user_id is null then return jsonb_build_object('ok', true, 'ziele', '[]'::jsonb); end if;
  select m.name into wer from privat.mitglieder m where m.user_id = n.user_id;
  inhalt := case when n.text like '⟦s:%' then 'hat einen Sticker geschickt' else left(regexp_replace(n.text, '\s+', ' ', 'g'), 180) end;
  return jsonb_build_object('ok', true, 'titel', coalesce(nullif(wer, ''), 'Chat'), 'text', inhalt,
    'ziele', coalesce((select jsonb_agg(jsonb_build_object('endpoint', a.endpoint, 'p256dh', a.p256dh, 'auth', a.auth))
      from privat.push_abo a join privat.mitglieder m on m.user_id = a.user_id
      where m.status = 'aktiv' and a.user_id <> n.user_id
        and (a.art = 'alle' or n.text ~* ('(^|[^[:alnum:]_])@(alle|' || regexp_replace(coalesce(m.name, ''), '([.^$*+?()\[\]{}|\\-])', '\\\1', 'g') || ')($|[^[:alnum:]_])'))), '[]'::jsonb));
end $$;

create or replace function public.push_weg(geheimnis text, endpunkte text[]) returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if geheimnis is null or geheimnis is distinct from (select c.push_geheimnis from privat.config c limit 1) then return jsonb_build_object('ok', false); end if;
  delete from privat.push_abo a where a.endpoint = any(endpunkte);
  return jsonb_build_object('ok', true);
end $$;

-- Jede neue Nachricht eines Mitglieds stößt die Edge Function an. Fehler dürfen das Senden nie verhindern.
create or replace function privat.chat_push_melden() returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if not new.bot and new.user_id is not null and exists (select 1 from privat.push_abo a where a.user_id <> new.user_id) then
    begin
      perform net.http_post(url := 'https://qiugzcfikbcsoqjrkhmi.supabase.co/functions/v1/chat-push',
        headers := jsonb_build_object('Content-Type', 'application/json'),
        body := jsonb_build_object('geheimnis', (select c.push_geheimnis from privat.config c limit 1), 'id', new.id));
    exception when others then null;
    end;
  end if;
  return null;
end $$;
drop trigger if exists chat_push_melden on privat.chat;
create trigger chat_push_melden after insert on privat.chat for each row execute function privat.chat_push_melden();

revoke all on function public.push_schluessel(), public.push_abo(text, text, text, text, text), public.push_abo_weg(text), public.push_stand(text), public.push_probe(text) from public, anon;
grant execute on function public.push_schluessel(), public.push_abo(text, text, text, text, text), public.push_abo_weg(text), public.push_stand(text), public.push_probe(text) to authenticated;
revoke all on function public.push_vapid(text), public.push_vapid_setzen(text, text, text), public.push_ziele(text, bigint, text), public.push_weg(text, text[]) from public, anon, authenticated;
grant execute on function public.push_vapid(text), public.push_vapid_setzen(text, text, text), public.push_ziele(text, bigint, text), public.push_weg(text, text[]) to service_role;
revoke all on function privat.chat_push_melden() from public, anon, authenticated;
