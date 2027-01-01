-- Auslosen: Gruppenzahl wählbar (d.gruppen = 1 oder 2), sonst wie bisher nach Teamzahl
CREATE OR REPLACE FUNCTION public.offen(was text, d jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare neu uuid; namen text[]; t1 text[]; t2 text[]; teamname text; s public.spiele; alt public.teams;
  na text; nb text; st_vorher text; st_nachher text; runde text; art text; sa int; sb int; g int; n int;
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für freigeschaltete Mitglieder'); end if;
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
        -- Gruppenzahl selbst gewählt (1 oder 2): Gruppen und Spiele neu anlegen
        g := case when d->>'gruppen' in ('1', '2') then (d->>'gruppen')::int end;
        select count(*) into n from public.teams where turnier_id = neu;
        if g is not null and n >= (case g when 1 then 3 else 4 end)
           and g <> coalesce((select max(gruppe) from public.teams where turnier_id = neu), 0) then
          delete from public.spiele where turnier_id = neu;
          update public.teams set gruppe = null where turnier_id = neu;
          update public.turniere set status = 'gruppen',
            weiter = case when g = 1 then case when n = 3 then 2 else 4 end else case when n >= 6 then 2 else 1 end end
          where id = neu;
          perform privat.start_gruppen(neu, g);
        end if;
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
