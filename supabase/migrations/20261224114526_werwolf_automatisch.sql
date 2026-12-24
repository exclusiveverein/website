-- Werwolf automatisch: Rollen erledigen ihre Aufgaben am eigenen Handy.
-- geheim: private Infos nur für diese Person (Seher-Ergebnisse, Opfer für die Hexe). daten: Stimmen mit mehreren Werten (Hexe).
-- Abstimmungsschlüssel: '<art>-<runde>' oder '<art>-<runde>-<spieler_id>' (dann darf nur diese Person, auch wenn tot, z. B. Jäger).
alter table privat.werwolf_spieler add column if not exists geheim jsonb;
alter table privat.werwolf_stimme add column if not exists daten jsonb;

create or replace function privat.werwolf_darf(abstimmung text, s privat.werwolf_spieler) returns boolean language sql immutable set search_path to '' as $$
  select abstimmung is not null and s.user_id is not null and s.spieler_id is not null and (
    case
      when split_part(abstimmung, '-', 3) <> '' then s.spieler_id = split_part(abstimmung, '-', 3)::int
      when split_part(abstimmung, '-', 1) in ('tag', 'bm') then s.lebt
      when split_part(abstimmung, '-', 1) = 'wolf' then s.lebt and s.rolle = 'werwolf'
      when split_part(abstimmung, '-', 1) = 'seher' then s.lebt and s.rolle = 'seher'
      when split_part(abstimmung, '-', 1) = 'hexe' then s.lebt and s.rolle = 'hexe'
      else false
    end)
$$;

create or replace function public.werwolf_sync(raum text, stand jsonb, abstimmung text, spieler jsonb) returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if not exists (select 1 from privat.werwolf_raum r where r.raum = werwolf_sync.raum and r.leiter = auth.uid()) then
    return jsonb_build_object('ok',false,'fehler','Nicht Spielleitung dieses Raums'); end if;
  update privat.werwolf_raum r set stand = werwolf_sync.stand, abstimmung = werwolf_sync.abstimmung, geaendert = now() where r.raum = werwolf_sync.raum;
  update privat.werwolf_spieler s set spieler_id = (x->>'id')::int, rolle = x->>'rolle', lebt = coalesce((x->>'lebt')::boolean, true), bm = coalesce((x->>'bm')::boolean, false),
      name = coalesce(nullif(left(trim(x->>'name'), 40), ''), s.name), geheim = x->'geheim'
    from jsonb_array_elements(coalesce(werwolf_sync.spieler, '[]'::jsonb)) x
    where s.raum = werwolf_sync.raum and s.user_id = (x->>'uid')::uuid;
  update privat.werwolf_spieler s set spieler_id = null, rolle = null, geheim = null
    where s.raum = werwolf_sync.raum and not exists (select 1 from jsonb_array_elements(coalesce(werwolf_sync.spieler, '[]'::jsonb)) x where (x->>'uid')::uuid = s.user_id);
  return jsonb_build_object('ok',true);
end $$;

create or replace function public.werwolf_teilnehmer(raum text) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare r privat.werwolf_raum;
begin
  select * into r from privat.werwolf_raum x where x.raum = werwolf_teilnehmer.raum and x.leiter = auth.uid();
  if r.raum is null then return jsonb_build_object('ok',false,'fehler','Nicht Spielleitung dieses Raums'); end if;
  return jsonb_build_object('ok',true,
    'spieler', coalesce((select jsonb_agg(jsonb_build_object('uid',s.user_id,'name',s.name,'id',s.spieler_id) order by s.name) from privat.werwolf_spieler s where s.raum = r.raum),'[]'::jsonb),
    'stimmen', coalesce((select jsonb_agg(jsonb_build_object('uid',v.user_id,'ziel',v.ziel,'daten',v.daten)) from privat.werwolf_stimme v where v.raum = r.raum and v.abstimmung = r.abstimmung),'[]'::jsonb));
end $$;

create or replace function public.werwolf_mein(raum text) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare r privat.werwolf_raum; s privat.werwolf_spieler; art text;
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  select * into r from privat.werwolf_raum x where x.raum = werwolf_mein.raum;
  if r.raum is null then return jsonb_build_object('ok',false,'fehler','Diesen Raum gibt es nicht'); end if;
  select * into s from privat.werwolf_spieler x where x.raum = r.raum and x.user_id = auth.uid();
  art := split_part(r.abstimmung, '-', 1);
  return jsonb_build_object('ok',true, 'stand', r.stand, 'dabei', s.user_id is not null,
    'ich', case when s.user_id is null then null else jsonb_build_object('name',s.name,'id',s.spieler_id,'rolle',s.rolle,'lebt',s.lebt,'bm',s.bm,'geheim',s.geheim) end,
    'abstimmung', case when r.abstimmung is null then null else jsonb_build_object('art',art,'darf',privat.werwolf_darf(r.abstimmung, s),
      'meine', (select jsonb_build_object('ziel', v.ziel, 'daten', v.daten) from privat.werwolf_stimme v where v.raum = r.raum and v.abstimmung = r.abstimmung and v.user_id = auth.uid())) end,
    'rudel', case when s.rolle = 'werwolf' then coalesce((select jsonb_agg(jsonb_build_object('name',w.name,'lebt',w.lebt,
        'ziel', case when art = 'wolf' then (select v.ziel from privat.werwolf_stimme v where v.raum = r.raum and v.abstimmung = r.abstimmung and v.user_id = w.user_id) end))
      from privat.werwolf_spieler w where w.raum = r.raum and w.rolle = 'werwolf'),'[]'::jsonb) end);
end $$;

drop function if exists public.werwolf_stimmen(text, int);
create or replace function public.werwolf_stimmen(raum text, ziel int default null, daten jsonb default null) returns jsonb language plpgsql security definer set search_path to '' as $$
declare r privat.werwolf_raum; s privat.werwolf_spieler;
begin
  select * into r from privat.werwolf_raum x where x.raum = werwolf_stimmen.raum;
  select * into s from privat.werwolf_spieler x where x.raum = werwolf_stimmen.raum and x.user_id = auth.uid();
  if r.abstimmung is null then return jsonb_build_object('ok',false,'fehler','Gerade läuft keine Abstimmung'); end if;
  if not privat.werwolf_darf(r.abstimmung, s) then return jsonb_build_object('ok',false,'fehler','Du bist gerade nicht dran'); end if;
  insert into privat.werwolf_stimme as v (raum, abstimmung, user_id, ziel, daten) values (r.raum, r.abstimmung, auth.uid(), werwolf_stimmen.ziel, werwolf_stimmen.daten)
  on conflict on constraint werwolf_stimme_pkey do update set ziel = excluded.ziel, daten = excluded.daten, zeit = now();
  return jsonb_build_object('ok',true);
end $$;
revoke all on function public.werwolf_stimmen(text, int, jsonb) from public, anon;
grant execute on function public.werwolf_stimmen(text, int, jsonb) to authenticated;
revoke all on function privat.werwolf_darf(text, privat.werwolf_spieler) from public, anon, authenticated;
