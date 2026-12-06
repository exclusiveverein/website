-- Turniere gehören zu einem GT und haben eine Spielart; Flunkyball wertet Sieg und Strafbiere
alter table public.turniere add column if not exists spiel text not null default 'beerpong' check (spiel in ('beerpong','flunkyball'));
alter table public.turniere add column if not exists gt text check (gt ~ '^\d{4}-\d$');
alter table public.spiele add column if not exists straf_a int check (straf_a between 0 and 20);
alter table public.spiele add column if not exists straf_b int check (straf_b between 0 and 20);
update public.turniere set gt = '2026-3' where gt is null and name ilike 'Silvester 2026%';

-- Rangfolge: Siege, Bilanz, weniger Strafbiere, Treffer, Los
create or replace function privat.start_ko(t uuid, weiter integer)
 returns void language plpgsql set search_path to ''
as $function$
declare gr int; gesamt int; paare text[]; i int; p text[]; a uuid; b uuid; runden int; r int; k int;
begin
  if exists (select 1 from public.spiele where turnier_id=t and phase='gruppe' and becher_a is null) then
    raise exception 'Es fehlen noch Gruppenergebnisse'; end if;
  select max(gruppe) into gr from public.teams where turnier_id=t;
  paare := case gr||'-'||weiter
    when '1-2' then array['1.1:1.2']
    when '1-4' then array['1.1:1.4','1.2:1.3']
    when '2-1' then array['1.1:2.1']
    when '2-2' then array['1.1:2.2','2.1:1.2']
    when '2-4' then array['1.1:2.4','2.2:1.3','2.1:1.4','1.2:2.3']
    when '4-1' then array['1.1:2.1','3.1:4.1']
    when '4-2' then array['1.1:2.2','3.1:4.2','2.1:1.2','4.1:3.2']
  end;
  if paare is null then raise exception 'Diese Finalrunde passt nicht zur Gruppenzahl'; end if;
  if exists (select 1 from public.teams where turnier_id=t group by gruppe having count(*) < weiter) then
    raise exception 'Eine Gruppe hat weniger als % Teams', weiter; end if;
  gesamt := array_length(paare,1);
  runden := case gesamt when 1 then 1 when 2 then 2 else 3 end;
  create temp table rang on commit drop as
    select tm.id, tm.gruppe, row_number() over (partition by tm.gruppe order by
      count(*) filter (where e.eigen > e.fremd) desc,
      coalesce(sum(e.eigen-e.fremd),0) desc, coalesce(sum(e.straf),0) asc, coalesce(sum(e.eigen),0) desc, tm.los) platz
    from public.teams tm
    left join lateral (
      select case when s.team_a=tm.id then s.becher_a else s.becher_b end eigen,
             case when s.team_a=tm.id then s.becher_b else s.becher_a end fremd,
             case when s.team_a=tm.id then s.straf_a else s.straf_b end straf
      from public.spiele s where s.turnier_id=t and s.phase='gruppe' and tm.id in (s.team_a,s.team_b)
    ) e on true
    where tm.turnier_id=t group by tm.id;
  for i in 1..gesamt loop
    p := string_to_array(replace(paare[i],':','.'),'.');
    select id into a from rang where gruppe=p[1]::int and platz=p[2]::int;
    select id into b from rang where gruppe=p[3]::int and platz=p[4]::int;
    insert into public.spiele(turnier_id,phase,runde,position,team_a,team_b,reihenfolge)
    values (t,'ko',1,i,a,b,100000+1000+i);
  end loop;
  k := gesamt;
  for r in 2..runden loop
    k := k/2;
    for i in 1..k loop
      insert into public.spiele(turnier_id,phase,runde,position,reihenfolge) values (t,'ko',r,i,100000+r*1000+i);
    end loop;
  end loop;
  if runden > 1 then
    insert into public.spiele(turnier_id,phase,runde,position,reihenfolge) values (t,'ko',runden,0,100000+runden*1000);
  end if;
  drop table rang;
  update public.spiele set tisch=null where turnier_id=t and becher_a is null;
  update public.turniere set status='ko' where id=t;
  perform privat.verteile(t);
end $function$;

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
      insert into public.verlauf(turnier_id, text)
      select neu, format('Ausgelost: %s Teams%s', count(*), case when max(gruppe) is null then '' else format(' in %s %s', max(gruppe), case when max(gruppe)=1 then 'Gruppe' else 'Gruppen' end) end)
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
      insert into public.verlauf(turnier_id, text) values (s.turnier_id,
        case when art = 'flunkyball' then
          format('%s%s: %s gewinnt gegen %s, Strafbiere %s : %s', runde, case when s.becher_a is null then '' else ' korrigiert' end,
            case when (d->>'a')::int > (d->>'b')::int then na else nb end, case when (d->>'a')::int > (d->>'b')::int then nb else na end,
            case when (d->>'a')::int > (d->>'b')::int then sa else sb end, case when (d->>'a')::int > (d->>'b')::int then sb else sa end)
        when s.becher_a is null then format('%s: %s %s : %s %s', runde, na, d->>'a', d->>'b', nb)
        else format('%s korrigiert: %s %s : %s %s (vorher %s : %s)', runde, na, d->>'a', d->>'b', nb, s.becher_a, s.becher_b) end);
      select status into st_nachher from public.turniere where id = s.turnier_id;
      if st_vorher = 'gruppen' and st_nachher = 'ko' then
        insert into public.verlauf(turnier_id, text) values (s.turnier_id, 'Gruppenphase beendet, K.-o.-Runde gestartet');
      elsif st_nachher = 'fertig' and st_vorher <> 'fertig' then
        insert into public.verlauf(turnier_id, text) values (s.turnier_id, 'Turnier beendet');
      end if;
    when 'team_name' then
      teamname := left(trim(d->>'name'),40);
      if coalesce(teamname,'') = '' then raise exception 'Name fehlt'; end if;
      select * into alt from public.teams where id=(d->>'team_id')::uuid;
      if alt.id is null then raise exception 'Team nicht gefunden'; end if;
      if alt.name <> teamname then
        update public.teams set name=teamname where id=alt.id;
        insert into public.verlauf(turnier_id, text) values (alt.turnier_id, format('Teamname: „%s“ heißt jetzt „%s“', alt.name, teamname));
      end if;
    else raise exception 'Unbekannte Aktion';
    end case;
  exception
    when unique_violation then return jsonb_build_object('ok',false,'fehler','Diesen Teamnamen gibt es schon');
    when others then return jsonb_build_object('ok',false,'fehler',sqlerrm);
  end;
  return jsonb_build_object('ok',true,'id',neu);
end $function$;
