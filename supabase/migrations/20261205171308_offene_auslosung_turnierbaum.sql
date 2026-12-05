-- Auslosen, Punkte und Teamnamen ohne PIN. Loeschen bleibt bei public.aktion mit PIN.
create function privat.auslosen(turniername text, namen text[], zweier boolean, tische int) returns uuid
language plpgsql set search_path = '' as $$
declare liste text[]; n int; t uuid; ids uuid[] := '{}'; neu uuid; i int; groesse int := 2; runden int := 1; m int; freilose int; bye int[]; k int := 1; r int; a uuid; b uuid; s1 text; s2 text;
begin
  select array_agg(left(trim(x),30) order by random()) into liste from unnest(namen) x where trim(x) <> '';
  n := coalesce(array_length(liste,1),0);
  if n > 64 then raise exception 'Höchstens 64 Namen'; end if;
  if (select count(distinct lower(x)) from unnest(liste) x) <> n then raise exception 'Jeder Name darf nur einmal vorkommen'; end if;
  if (zweier and n < 3) or (not zweier and n < 2) then raise exception 'Zu wenige Namen'; end if;
  if (case when zweier then (n+1)/2 else n end) > 32 then raise exception 'Höchstens 32 Teams'; end if;
  insert into public.turniere(name,tische,status)
  values (coalesce(nullif(left(trim(turniername),60),''),'Bier-Pong'), greatest(1,least(coalesce(tische,2),8)), 'ko') returning id into t;
  i := 1;
  while i <= n loop
    if zweier then
      s1 := liste[i]; s2 := coalesce(liste[i+1],''); i := i+2;
      insert into public.teams(turnier_id,name,spieler1,spieler2)
      values (t, case when s2='' then s1 else s1||' & '||s2 end, s1, s2) returning id into neu;
    else
      s1 := liste[i]; i := i+1;
      insert into public.teams(turnier_id,name,spieler1,spieler2) values (t,s1,s1,'') returning id into neu;
    end if;
    ids := ids || neu;
  end loop;
  n := array_length(ids,1);
  while groesse < n loop groesse := groesse*2; runden := runden+1; end loop;
  m := groesse/2; freilose := groesse-n;
  -- Freilose gleichmaessig ueber den Baum verteilen (Bit-Umkehr-Reihenfolge)
  select coalesce(array_agg(p),'{}') into bye from (
    select p from generate_series(1,m) p
    order by (select coalesce(sum((((p-1) >> j) & 1) << (runden-2-j)),0) from generate_series(0,runden-2) j), p
    limit freilose) q;
  for r in 2..runden loop
    for i in 1..(groesse >> r) loop
      insert into public.spiele(turnier_id,phase,runde,position,reihenfolge) values (t,'ko',r,i,r*1000+i);
    end loop;
  end loop;
  for i in 1..m loop
    a := ids[k]; k := k+1;
    if i = any(bye) then
      if i % 2 = 1 then update public.spiele set team_a=a where turnier_id=t and runde=2 and position=(i+1)/2;
      else update public.spiele set team_b=a where turnier_id=t and runde=2 and position=(i+1)/2; end if;
    else
      b := ids[k]; k := k+1;
      insert into public.spiele(turnier_id,phase,runde,position,team_a,team_b,reihenfolge) values (t,'ko',1,i,a,b,1000+i);
    end if;
  end loop;
  if n >= 4 then
    insert into public.spiele(turnier_id,phase,runde,position,reihenfolge) values (t,'ko',runden,0,runden*1000);
  end if;
  perform privat.verteile(t);
  return t;
end $$;

create function public.offen(was text, d jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare neu uuid; namen text[]; teamname text;
begin
  begin
    case was
    when 'losen' then
      perform pg_advisory_xact_lock(4711);
      if (select count(*) from public.turniere where created_at > now() - interval '1 hour') >= 20 then
        raise exception 'Zu viele neue Turniere. Bitte später erneut versuchen.'; end if;
      if jsonb_array_length(d->'namen') > 64 then raise exception 'Höchstens 64 Namen'; end if;
      select array_agg(x) into namen from jsonb_array_elements_text(d->'namen') x;
      neu := privat.auslosen(d->>'name', namen, coalesce((d->>'zweier')::boolean,true), (d->>'tische')::int);
    when 'ergebnis' then perform privat.ergebnis((d->>'spiel_id')::uuid,(d->>'a')::int,(d->>'b')::int);
    when 'team_name' then
      teamname := left(trim(d->>'name'),40);
      if coalesce(teamname,'') = '' then raise exception 'Name fehlt'; end if;
      update public.teams set name=teamname where id=(d->>'team_id')::uuid;
    else raise exception 'Unbekannte Aktion';
    end case;
  exception
    when unique_violation then return jsonb_build_object('ok',false,'fehler','Diesen Teamnamen gibt es schon');
    when others then return jsonb_build_object('ok',false,'fehler',sqlerrm);
  end;
  return jsonb_build_object('ok',true,'id',neu);
end $$;
revoke all on function public.offen(text,jsonb) from public;
grant execute on function public.offen(text,jsonb) to anon, authenticated;
