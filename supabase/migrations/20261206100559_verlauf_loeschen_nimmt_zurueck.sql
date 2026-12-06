-- Verlaufseinträge kennen ihr Spiel bzw. Team und den Stand davor. Löschen nimmt die Änderung im Turnier zurück.
alter table public.verlauf add column if not exists art text check (art in ('auslosung','ergebnis','name','status'));
alter table public.verlauf add column if not exists spiel_id uuid references public.spiele(id) on delete set null;
alter table public.verlauf add column if not exists team_id uuid references public.teams(id) on delete set null;
alter table public.verlauf add column if not exists vorher jsonb;

-- Ergebnis eines Spiels auf den Stand davor zurücksetzen (vorher = {a,b,sa,sb}, a = null heißt: noch nicht gespielt)
create or replace function privat.ergebnis_zuruecknehmen(sid uuid, vorher jsonb)
 returns void language plpgsql set search_path to ''
as $function$
declare s public.spiele; st text; w int; letzte int; va int := (vorher->>'a')::int; vb int := (vorher->>'b')::int;
begin
  select * into s from public.spiele where id = sid for update;
  if s.id is null then raise exception 'Spiel gibt es nicht mehr'; end if;
  select status, weiter into st, w from public.turniere where id = s.turnier_id for update;

  if s.phase = 'gruppe' then
    if st in ('ko','fertig') then
      if exists (select 1 from public.spiele where turnier_id = s.turnier_id and phase = 'ko' and becher_a is not null) then
        raise exception 'Die K.-o.-Runde hat schon Ergebnisse. Erst diese Einträge löschen.'; end if;
      delete from public.spiele where turnier_id = s.turnier_id and phase = 'ko';
      delete from public.verlauf where turnier_id = s.turnier_id and art = 'status';
      update public.turniere set status = 'gruppen' where id = s.turnier_id;
    end if;
    update public.spiele set becher_a = va, becher_b = vb, straf_a = (vorher->>'sa')::int, straf_b = (vorher->>'sb')::int,
      fertig_um = case when va is null then null else fertig_um end, tisch = null where id = sid;
    if w is not null and w > 0 and not exists (select 1 from public.spiele where turnier_id = s.turnier_id and phase = 'gruppe' and becher_a is null) then
      perform privat.start_ko(s.turnier_id, w);
    else
      perform privat.verteile(s.turnier_id);
    end if;
    return;
  end if;

  -- K.-o.-Spiel: Folgespiele dürfen noch nicht gespielt sein
  select max(runde) into letzte from public.spiele where turnier_id = s.turnier_id and phase = 'ko';
  if s.runde < letzte and exists (select 1 from public.spiele where turnier_id = s.turnier_id and phase = 'ko' and runde = s.runde + 1
      and becher_a is not null and (position = (s.position + 1) / 2 or (s.runde + 1 = letzte and position = 0))) then
    raise exception 'Das Folgespiel ist schon gespielt. Erst diesen Eintrag löschen.'; end if;
  if va is null then
    if s.runde < letzte then
      update public.spiele set team_a = case when s.position % 2 = 1 then null else team_a end,
                               team_b = case when s.position % 2 = 0 then null else team_b end, tisch = null
      where turnier_id = s.turnier_id and phase = 'ko' and runde = s.runde + 1
        and (position = (s.position + 1) / 2 or (s.runde + 1 = letzte and position = 0));
    end if;
    update public.spiele set becher_a = null, becher_b = null, straf_a = null, straf_b = null, fertig_um = null, tisch = null where id = sid;
    update public.turniere set status = 'ko' where id = s.turnier_id and status = 'fertig';
    perform privat.verteile(s.turnier_id);
  else
    perform privat.ergebnis(sid, va, vb);
    update public.spiele set straf_a = (vorher->>'sa')::int, straf_b = (vorher->>'sb')::int where id = sid;
  end if;
end $function$;

create or replace function public.verlauf_aktion(was text, d jsonb)
 returns jsonb language plpgsql security definer set search_path to ''
as $$
declare v public.verlauf;
begin
  if not public.ist_mitglied(true) then return jsonb_build_object('ok',false,'fehler','Nur für den Vorstand'); end if;
  select * into v from public.verlauf where id = (d->>'id')::bigint;
  if v.id is null then return jsonb_build_object('ok',false,'fehler','Eintrag nicht gefunden'); end if;
  case was
  when 'aendern' then
    if v.art in ('ergebnis','name','auslosung') then
      return jsonb_build_object('ok',false,'fehler','Ergebnisse und Namen im Turnier selbst ändern, der Verlauf schreibt das mit.'); end if;
    if coalesce(trim(d->>'text'),'') = '' then return jsonb_build_object('ok',false,'fehler','Text ist leer'); end if;
    update public.verlauf x set text = left(trim(d->>'text'),300) where x.id = v.id;
  when 'loeschen' then
    if v.art = 'auslosung' then
      return jsonb_build_object('ok',false,'fehler','Die Auslosung lässt sich nicht zurücknehmen. Das ganze Turnier über die Verwaltung löschen.'); end if;
    if v.art = 'ergebnis' and v.spiel_id is not null then
      if exists (select 1 from public.verlauf x where x.spiel_id = v.spiel_id and x.art = 'ergebnis' and x.id > v.id) then
        return jsonb_build_object('ok',false,'fehler','Zu diesem Spiel gibt es einen neueren Eintrag. Erst den löschen.'); end if;
      perform privat.ergebnis_zuruecknehmen(v.spiel_id, coalesce(v.vorher, '{}'::jsonb));
    elsif v.art = 'name' and v.team_id is not null then
      if exists (select 1 from public.verlauf x where x.team_id = v.team_id and x.art = 'name' and x.id > v.id) then
        return jsonb_build_object('ok',false,'fehler','Für dieses Team gibt es eine neuere Namensänderung. Erst die löschen.'); end if;
      update public.teams set name = v.vorher->>'name' where id = v.team_id;
    end if;
    delete from public.verlauf x where x.id = v.id;
  else return jsonb_build_object('ok',false,'fehler','Unbekannte Aktion');
  end case;
  return jsonb_build_object('ok',true);
exception
  when unique_violation then return jsonb_build_object('ok',false,'fehler','Den alten Teamnamen gibt es inzwischen schon');
  when others then return jsonb_build_object('ok',false,'fehler',sqlerrm);
end $$;

-- offen(): Verlauf mit Art, Spiel/Team und Stand davor schreiben
create or replace function public.offen(was text, d jsonb)
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare neu uuid; namen text[]; t1 text[]; t2 text[]; teamname text; s public.spiele; alt public.teams;
  na text; nb text; st_vorher text; st_nachher text; runde text; art text; sa int; sb int;
begin
  begin
    case was
    when 'losen', 'losen_toepfe' then
      perform pg_advisory_xact_lock(4711);
      if (select count(*) from public.turniere where created_at > now() - interval '1 hour') >= 20 then
        raise exception 'Zu viele neue Turniere. Bitte später erneut versuchen.'; end if;
      if was = 'losen' then
        if jsonb_array_length(d->'namen') > 64 then raise exception 'Höchstens 64 Namen'; end if;
        select array_agg(x) into namen from jsonb_array_elements_text(d->'namen') x;
        neu := privat.auslosen(d->>'name', namen, coalesce((d->>'zweier')::boolean,true), (d->>'tische')::int);
      else
        if jsonb_array_length(d->'topf1') + jsonb_array_length(d->'topf2') > 64 then raise exception 'Zu viele Namen'; end if;
        select coalesce(array_agg(x),'{}') into t1 from jsonb_array_elements_text(d->'topf1') x;
        select coalesce(array_agg(x),'{}') into t2 from jsonb_array_elements_text(d->'topf2') x;
        neu := privat.auslosen_toepfe(d->>'name', t1, t2, (d->>'tische')::int);
      end if;
      update public.turniere set spiel = case when d->>'spiel' = 'flunkyball' then 'flunkyball' else 'beerpong' end,
        gt = case when coalesce(d->>'gt','') ~ '^\d{4}-\d$' then d->>'gt' end where id = neu;
      insert into public.verlauf(turnier_id, text, art)
      select neu, format('Ausgelost: %s Teams%s', count(*), case when max(gruppe) is null then '' else format(' in %s %s', max(gruppe), case when max(gruppe)=1 then 'Gruppe' else 'Gruppen' end) end), 'auslosung'
      from public.teams where turnier_id = neu;
    when 'ergebnis' then
      select * into s from public.spiele where id = (d->>'spiel_id')::uuid;
      if s.id is null then raise exception 'Spiel nicht gefunden'; end if;
      select status, spiel into st_vorher, art from public.turniere where id = s.turnier_id;
      perform privat.ergebnis(s.id, (d->>'a')::int, (d->>'b')::int);
      if art = 'flunkyball' then
        sa := greatest(0, least(20, coalesce((d->>'straf_a')::int, 0)));
        sb := greatest(0, least(20, coalesce((d->>'straf_b')::int, 0)));
        update public.spiele set straf_a = sa, straf_b = sb where id = s.id;
      end if;
      select name into na from public.teams where id = s.team_a;
      select name into nb from public.teams where id = s.team_b;
      runde := case when s.phase = 'gruppe' then format('Gruppe %s', substr('ABCD', s.gruppe, 1)) else 'K.-o.-Runde' end;
      insert into public.verlauf(turnier_id, text, art, spiel_id, vorher) values (s.turnier_id,
        case when art = 'flunkyball' then
          format('%s%s: %s gewinnt gegen %s, Strafbiere %s : %s', runde, case when s.becher_a is null then '' else ' korrigiert' end,
            case when (d->>'a')::int > (d->>'b')::int then na else nb end, case when (d->>'a')::int > (d->>'b')::int then nb else na end,
            case when (d->>'a')::int > (d->>'b')::int then sa else sb end, case when (d->>'a')::int > (d->>'b')::int then sb else sa end)
        when s.becher_a is null then format('%s: %s %s : %s %s', runde, na, d->>'a', d->>'b', nb)
        else format('%s korrigiert: %s %s : %s %s (vorher %s : %s)', runde, na, d->>'a', d->>'b', nb, s.becher_a, s.becher_b) end,
        'ergebnis', s.id, jsonb_build_object('a', s.becher_a, 'b', s.becher_b, 'sa', s.straf_a, 'sb', s.straf_b));
      select status into st_nachher from public.turniere where id = s.turnier_id;
      if st_vorher = 'gruppen' and st_nachher = 'ko' then
        insert into public.verlauf(turnier_id, text, art) values (s.turnier_id, 'Gruppenphase beendet, K.-o.-Runde gestartet', 'status');
      elsif st_nachher = 'fertig' and st_vorher <> 'fertig' then
        insert into public.verlauf(turnier_id, text, art) values (s.turnier_id, 'Turnier beendet', 'status');
      end if;
    when 'team_name' then
      teamname := left(trim(d->>'name'),40);
      if coalesce(teamname,'') = '' then raise exception 'Name fehlt'; end if;
      select * into alt from public.teams where id=(d->>'team_id')::uuid;
      if alt.id is null then raise exception 'Team nicht gefunden'; end if;
      if alt.name <> teamname then
        update public.teams set name=teamname where id=alt.id;
        insert into public.verlauf(turnier_id, text, art, team_id, vorher) values (alt.turnier_id,
          format('Teamname: „%s“ heißt jetzt „%s“', alt.name, teamname), 'name', alt.id, jsonb_build_object('name', alt.name));
      end if;
    else raise exception 'Unbekannte Aktion';
    end case;
  exception
    when unique_violation then return jsonb_build_object('ok',false,'fehler','Diesen Teamnamen gibt es schon');
    when others then return jsonb_build_object('ok',false,'fehler',sqlerrm);
  end;
  return jsonb_build_object('ok',true,'id',neu);
end $function$;
