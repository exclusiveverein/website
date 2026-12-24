-- Werwolf: Spielleitung lädt Mitglieder per E-Mail ein; Eingeladene sehen ihren Raum sofort (persönliche Ansicht übers Konto).
-- teilnehmer liefert zusätzlich den Schlüssel der offenen Abstimmung, damit die Automatik keine alten Stimmen zählt.
create or replace function public.werwolf_einladen(raum text, email text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare u uuid; n text;
begin
  if not exists (select 1 from privat.werwolf_raum r where r.raum = werwolf_einladen.raum and r.leiter = auth.uid()) then
    return jsonb_build_object('ok',false,'fehler','Nicht Spielleitung dieses Raums'); end if;
  select m.user_id, m.name into u, n from privat.mitglieder m join auth.users a on a.id = m.user_id
    where lower(a.email) = lower(trim(werwolf_einladen.email)) and m.status = 'aktiv';
  if u is null then return jsonb_build_object('ok',false,'fehler','Kein freigeschaltetes Mitglied mit dieser Adresse'); end if;
  insert into privat.werwolf_spieler (raum, user_id, name) values (werwolf_einladen.raum, u, coalesce(nullif(trim(n),''),'Mitglied')) on conflict do nothing;
  return jsonb_build_object('ok',true,'name',n);
end $$;

create or replace function public.werwolf_meine_raeume() returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false); end if;
  return jsonb_build_object('ok',true,'raeume', coalesce((select jsonb_agg(s.raum order by r.geaendert desc) from privat.werwolf_spieler s
    join privat.werwolf_raum r on r.raum = s.raum where s.user_id = auth.uid() and r.geaendert > now() - interval '12 hours'),'[]'::jsonb));
end $$;

create or replace function public.werwolf_teilnehmer(raum text) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare r privat.werwolf_raum;
begin
  select * into r from privat.werwolf_raum x where x.raum = werwolf_teilnehmer.raum and x.leiter = auth.uid();
  if r.raum is null then return jsonb_build_object('ok',false,'fehler','Nicht Spielleitung dieses Raums'); end if;
  return jsonb_build_object('ok',true, 'abstimmung', r.abstimmung,
    'spieler', coalesce((select jsonb_agg(jsonb_build_object('uid',s.user_id,'name',s.name,'id',s.spieler_id) order by s.name) from privat.werwolf_spieler s where s.raum = r.raum),'[]'::jsonb),
    'stimmen', coalesce((select jsonb_agg(jsonb_build_object('uid',v.user_id,'ziel',v.ziel,'daten',v.daten)) from privat.werwolf_stimme v where v.raum = r.raum and v.abstimmung = r.abstimmung),'[]'::jsonb));
end $$;

revoke all on function public.werwolf_einladen(text, text), public.werwolf_meine_raeume() from public, anon;
grant execute on function public.werwolf_einladen(text, text), public.werwolf_meine_raeume() to authenticated;
