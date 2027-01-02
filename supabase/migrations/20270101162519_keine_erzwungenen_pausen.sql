-- Freie Tische werden sofort belegt. Pausen regeln die Teams selbst, die Dauer seit dem
-- letzten Spiel bestimmt nur noch die Reihenfolge (am längsten ausgeruht zuerst).
create or replace function privat.verteile(t uuid) returns void
language plpgsql set search_path to '' as $function$
declare s record; frei int; n int;
begin
  select tische into n from public.turniere where id=t;
  for s in select sp.* from public.spiele sp where sp.turnier_id=t and sp.becher_a is null and sp.tisch is null
      and sp.team_a is not null and sp.team_b is not null
      order by greatest(coalesce((select max(y.fertig_um) from public.spiele y where y.turnier_id=t and sp.team_a in (y.team_a,y.team_b)), '-infinity'),
                 coalesce((select max(y.fertig_um) from public.spiele y where y.turnier_id=t and sp.team_b in (y.team_a,y.team_b)), '-infinity')),
        sp.reihenfolge loop
    select min(g) into frei from generate_series(1,n) g where not exists
      (select 1 from public.spiele x where x.turnier_id=t and x.becher_a is null and x.tisch=g);
    exit when frei is null;
    if not exists (select 1 from public.spiele x where x.turnier_id=t and x.becher_a is null and x.tisch is not null
        and (x.team_a in (s.team_a,s.team_b) or x.team_b in (s.team_a,s.team_b))) then
      update public.spiele set tisch=frei where id=s.id;
    end if;
  end loop;
end $function$;
