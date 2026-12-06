-- Teams sollen nie direkt nach ihrem Spiel wieder antreten: Wer in den letzten Spielen (so viele wie Tische) gespielt hat, pausiert.
alter table public.spiele add column if not exists fertig_um timestamptz;

create or replace function privat.ergebnis(sid uuid, a integer, b integer)
 returns void language plpgsql set search_path to ''
as $function$
declare s public.spiele; st text; w int; letzte int; sieger uuid; verlierer uuid; ziel record;
begin
  select * into s from public.spiele where id=sid for update;
  if s.id is null or s.team_a is null or s.team_b is null then raise exception 'Spiel noch nicht spielbar'; end if;
  if a is null or b is null or a<0 or b<0 or a>50 or b>50 or a=b then raise exception 'Ungültiges Ergebnis (kein Unentschieden)'; end if;
  select status, weiter into st, w from public.turniere where id=s.turnier_id for update;
  if s.phase='gruppe' and st<>'gruppen' then raise exception 'Gruppenphase ist abgeschlossen'; end if;
  sieger := case when a>b then s.team_a else s.team_b end;
  verlierer := case when a>b then s.team_b else s.team_a end;
  if s.phase='ko' then
    select max(runde) into letzte from public.spiele where turnier_id=s.turnier_id and phase='ko';
    if s.runde < letzte then
      if exists (select 1 from public.spiele where turnier_id=s.turnier_id and phase='ko' and runde=s.runde+1
          and becher_a is not null and (position=(s.position+1)/2 or (s.runde+1=letzte and position=0))) then
        raise exception 'Folgespiel ist schon gespielt'; end if;
      for ziel in select * from public.spiele where turnier_id=s.turnier_id and phase='ko' and runde=s.runde+1
          and (position=(s.position+1)/2 or (s.runde+1=letzte and position=0)) loop
        if s.position % 2 = 1 then
          update public.spiele set team_a = case when ziel.position=0 then verlierer else sieger end, tisch=null where id=ziel.id;
        else
          update public.spiele set team_b = case when ziel.position=0 then verlierer else sieger end, tisch=null where id=ziel.id;
        end if;
      end loop;
    end if;
  end if;
  update public.spiele set becher_a=a, becher_b=b, fertig_um=coalesce(fertig_um, now()) where id=sid;
  if s.phase='ko' and not exists (select 1 from public.spiele where turnier_id=s.turnier_id and becher_a is null) then
    update public.turniere set status='fertig' where id=s.turnier_id;
  end if;
  if s.phase='gruppe' and w is not null and w > 0
     and not exists (select 1 from public.spiele where turnier_id=s.turnier_id and phase='gruppe' and becher_a is null) then
    perform privat.start_ko(s.turnier_id, w);
  else
    perform privat.verteile(s.turnier_id);
  end if;
end $function$;

create or replace function privat.verteile(t uuid)
 returns void language plpgsql set search_path to ''
as $function$
declare s record; frei int; n int; frisch uuid[]; runde int;
begin
  select tische into n from public.turniere where id=t;
  -- Teams aus den zuletzt beendeten Spielen (so viele wie Tische) pausieren
  select coalesce(array_agg(x), '{}') into frisch from (
    select unnest(array[l.team_a, l.team_b]) x from (
      select team_a, team_b from public.spiele where turnier_id=t and fertig_um is not null order by fertig_um desc limit n) l) u;
  -- Runde 1: nur Spiele ohne frische Teams. Runde 2 nur, wenn sonst gar nichts läuft (sonst bliebe das Turnier stehen).
  for runde in 1..2 loop
    exit when runde = 2 and exists (select 1 from public.spiele x where x.turnier_id=t and x.becher_a is null and x.tisch is not null);
    for s in select * from public.spiele where turnier_id=t and becher_a is null and tisch is null
        and team_a is not null and team_b is not null
        order by (team_a = any(frisch))::int + (team_b = any(frisch))::int, reihenfolge loop
      if runde = 1 and (s.team_a = any(frisch) or s.team_b = any(frisch)) then continue; end if;
      select min(g) into frei from generate_series(1,n) g where not exists
        (select 1 from public.spiele x where x.turnier_id=t and x.becher_a is null and x.tisch=g);
      exit when frei is null;
      if not exists (select 1 from public.spiele x where x.turnier_id=t and x.becher_a is null and x.tisch is not null
          and (x.team_a in (s.team_a,s.team_b) or x.team_b in (s.team_a,s.team_b))) then
        update public.spiele set tisch=frei where id=s.id;
        if runde = 2 then exit; end if;
      end if;
    end loop;
  end loop;
end $function$;
