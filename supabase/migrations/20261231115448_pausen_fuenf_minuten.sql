-- Pausen ohne leere Tische: Es pausieren die Teams des gerade beendeten Spiels und alle, die in den letzten 5 Minuten
-- fertig wurden. Freie Tische werden sonst sofort belegt, Spiele mit den am längsten ausgeruhten Teams zuerst.
-- Vorher pausierten die Teams der letzten Spiele (so viele wie Tische); bei 7 bis 10 Teams blieb dadurch fast immer
-- nur ein Tisch belegt und ein Turnier mit 3 Tischen dauerte länger als mit 2.
CREATE OR REPLACE FUNCTION privat.verteile(t uuid) RETURNS void LANGUAGE plpgsql SET search_path TO '' AS $function$
declare s record; frei int; n int; frisch uuid[]; runde int;
begin
  select tische into n from public.turniere where id=t;
  select coalesce(array_agg(x), '{}') into frisch from (
    select unnest(array[l.team_a, l.team_b]) x from (
      (select team_a, team_b from public.spiele where turnier_id=t and fertig_um is not null order by fertig_um desc limit 1)
      union all
      (select team_a, team_b from public.spiele where turnier_id=t and fertig_um > now() - interval '5 minutes')) l) u;
  for runde in 1..2 loop
    exit when runde = 2 and exists (select 1 from public.spiele x where x.turnier_id=t and x.becher_a is null and x.tisch is not null);
    for s in select sp.* from public.spiele sp where sp.turnier_id=t and sp.becher_a is null and sp.tisch is null
        and sp.team_a is not null and sp.team_b is not null
        order by (sp.team_a = any(frisch))::int + (sp.team_b = any(frisch))::int,
          greatest(coalesce((select max(y.fertig_um) from public.spiele y where y.turnier_id=t and sp.team_a in (y.team_a,y.team_b)), '-infinity'),
                   coalesce((select max(y.fertig_um) from public.spiele y where y.turnier_id=t and sp.team_b in (y.team_a,y.team_b)), '-infinity')),
          sp.reihenfolge loop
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
