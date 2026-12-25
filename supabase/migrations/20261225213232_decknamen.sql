-- Decknamen: der geheime Schlüssel (welches Wort zu welchem Team gehört) liegt nur hier.
-- Die Datenbank würfelt ihn selbst aus, nur die beiden Hinweisgeber bekommen ihn; aufgedeckte Karten sind für alle sichtbar.
-- Nur über SECURITY DEFINER-RPCs erreichbar, kein Log (Spieldaten), Runden nach 2 Tagen weg.
create table privat.dn_runde (
  raum text primary key check (raum ~ '^\d{4}$'),
  karte text[] not null check (array_length(karte, 1) = 25),
  aufgedeckt boolean[] not null default array_fill(false, array[25]),
  spione uuid[] not null check (array_length(spione, 1) = 2),
  beginnt text not null check (beginnt in ('rot', 'blau')),
  runde int not null default 1,
  erstellt timestamptz not null default now()
);
alter table privat.dn_runde enable row level security;

-- Neue Runde: Startteam 9 Karten, das andere 8, 7 Passanten, 1 Kater, zufällig verteilt.
create or replace function public.dn_neu(raum text, spion_rot uuid, spion_blau uuid, beginnt text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare k text[]; andere text; n int;
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  if dn_neu.raum !~ '^\d{4}$' then return jsonb_build_object('ok',false,'fehler','Raum ungültig'); end if;
  if dn_neu.beginnt not in ('rot','blau') then return jsonb_build_object('ok',false,'fehler','Team ungültig'); end if;
  if dn_neu.spion_rot is null or dn_neu.spion_blau is null or dn_neu.spion_rot = dn_neu.spion_blau then return jsonb_build_object('ok',false,'fehler','Zwei verschiedene Hinweisgeber nötig'); end if;
  andere := case when dn_neu.beginnt = 'rot' then 'blau' else 'rot' end;
  select array_agg(f order by random()) into k from (
    select dn_neu.beginnt as f from generate_series(1, 9)
    union all select andere from generate_series(1, 8)
    union all select 'neutral' from generate_series(1, 7)
    union all select 'kater') t;
  delete from privat.dn_runde r where r.erstellt < now() - interval '2 days';
  insert into privat.dn_runde as r (raum, karte, spione, beginnt) values (dn_neu.raum, k, array[dn_neu.spion_rot, dn_neu.spion_blau], dn_neu.beginnt)
  on conflict on constraint dn_runde_pkey do update set karte = excluded.karte, aufgedeckt = array_fill(false, array[25]), spione = excluded.spione, beginnt = excluded.beginnt, runde = r.runde + 1, erstellt = now()
  returning r.runde into n;
  return jsonb_build_object('ok', true, 'runde', n);
end $$;

-- Den ganzen Schlüssel bekommen nur die beiden Hinweisgeber.
create or replace function public.dn_schluessel(raum text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare r privat.dn_runde;
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  select * into r from privat.dn_runde x where x.raum = dn_schluessel.raum;
  if not found then return jsonb_build_object('ok',false,'fehler','Keine Runde'); end if;
  if not (auth.uid() = any(r.spione)) then return jsonb_build_object('ok',false,'fehler','Nur für Hinweisgeber'); end if;
  return jsonb_build_object('ok', true, 'runde', r.runde, 'karte', to_jsonb(r.karte));
end $$;

-- Eine Karte aufdecken: danach kennt jeder ihre Farbe. Gibt alle aufgedeckten Farben zurück (verdeckte als null).
create or replace function public.dn_aufdecken(raum text, nr int) returns jsonb language plpgsql security definer set search_path to '' as $$
declare r privat.dn_runde;
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  if dn_aufdecken.nr is null or dn_aufdecken.nr not between 0 and 24 then return jsonb_build_object('ok',false,'fehler','Karte ungültig'); end if;
  update privat.dn_runde x set aufgedeckt[dn_aufdecken.nr + 1] = true where x.raum = dn_aufdecken.raum returning * into r;
  if not found then return jsonb_build_object('ok',false,'fehler','Keine Runde'); end if;
  return jsonb_build_object('ok', true, 'runde', r.runde, 'farbe', r.karte[dn_aufdecken.nr + 1],
    'offen', (select jsonb_agg(case when r.aufgedeckt[i] then to_jsonb(r.karte[i]) else 'null'::jsonb end order by i) from generate_series(1, 25) i));
end $$;

-- Öffentlicher Stand (für eine neue Leitung): nur die aufgedeckten Farben.
create or replace function public.dn_offen(raum text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare r privat.dn_runde;
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  select * into r from privat.dn_runde x where x.raum = dn_offen.raum;
  if not found then return jsonb_build_object('ok',false,'fehler','Keine Runde'); end if;
  return jsonb_build_object('ok', true, 'runde', r.runde, 'beginnt', r.beginnt,
    'offen', (select jsonb_agg(case when r.aufgedeckt[i] then to_jsonb(r.karte[i]) else 'null'::jsonb end order by i) from generate_series(1, 25) i));
end $$;

revoke all on function public.dn_neu(text, uuid, uuid, text), public.dn_schluessel(text), public.dn_aufdecken(text, int), public.dn_offen(text) from public, anon;
grant execute on function public.dn_neu(text, uuid, uuid, text), public.dn_schluessel(text), public.dn_aufdecken(text, int), public.dn_offen(text) to authenticated;
