-- Wird ein K.-o.-Ergebnis zurückgenommen, verschwindet auch der Eintrag „Turnier beendet“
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
    if st = 'fertig' then
      update public.turniere set status = 'ko' where id = s.turnier_id;
      delete from public.verlauf where turnier_id = s.turnier_id and art = 'status' and text = 'Turnier beendet';
    end if;
    perform privat.verteile(s.turnier_id);
  else
    perform privat.ergebnis(sid, va, vb);
    update public.spiele set straf_a = (vorher->>'sa')::int, straf_b = (vorher->>'sb')::int where id = sid;
  end if;
end $function$;
