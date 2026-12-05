-- Zwei Toepfe: je eine Person aus Topf 1 und Topf 2 bilden ein Team.
-- Danach Gruppenphase; die K.-o.-Runde startet automatisch, wenn alle Gruppenspiele eingetragen sind.
alter table public.turniere add column weiter int;

-- Format je Teamzahl (muss zu src/lib/format.ts passen): Gruppen und Weiterkommende pro Gruppe
create function privat.format(teams int, out gruppen int, out weiter int) language sql immutable as $$
  select case when teams <= 2 then 0 when teams <= 5 then 1 when teams <= 11 then 2 else 4 end,
         case when teams <= 2 then 0 when teams = 3 then 2 when teams <= 5 then 4 else 2 end
$$;

create function privat.auslosen_toepfe(turniername text, topf1 text[], topf2 text[], tische int) returns uuid
language plpgsql set search_path = '' as $$
declare a text[]; b text[]; rest text[]; n int; i int; t uuid; f record; alle text[];
begin
  select coalesce(array_agg(left(trim(x),30) order by random()),'{}') into a from unnest(topf1) x where trim(x) <> '';
  select coalesce(array_agg(left(trim(x),30) order by random()),'{}') into b from unnest(topf2) x where trim(x) <> '';
  alle := a || b;
  if (select count(distinct lower(x)) from unnest(alle) x) <> coalesce(array_length(alle,1),0) then
    raise exception 'Jeder Name darf nur einmal vorkommen (auch über beide Töpfe)'; end if;
  if coalesce(array_length(alle,1),0) < 4 then raise exception 'Mindestens 4 Personen'; end if;
  if array_length(alle,1) > 32 then raise exception 'Höchstens 32 Personen'; end if;
  if coalesce(array_length(a,1),0) = 0 or coalesce(array_length(b,1),0) = 0 then raise exception 'Beide Töpfe brauchen Namen'; end if;
  insert into public.turniere(name,tische,status)
  values (coalesce(nullif(left(trim(turniername),60),''),'Bier-Pong'), greatest(1,least(coalesce(tische,2),8)), 'anmeldung') returning id into t;
  n := least(array_length(a,1), array_length(b,1));
  for i in 1..n loop
    insert into public.teams(turnier_id,name,spieler1,spieler2) values (t, a[i]||' & '||b[i], a[i], b[i]);
  end loop;
  -- Ueberzaehlige aus dem groesseren Topf werden untereinander gelost, eine Person bleibt notfalls allein
  rest := case when array_length(a,1) > n then a[n+1:] else b[n+1:] end;
  i := 1;
  while i <= coalesce(array_length(rest,1),0) loop
    if i+1 <= array_length(rest,1) then
      insert into public.teams(turnier_id,name,spieler1,spieler2) values (t, rest[i]||' & '||rest[i+1], rest[i], rest[i+1]);
    else
      insert into public.teams(turnier_id,name,spieler1,spieler2) values (t, rest[i], rest[i], '');
    end if;
    i := i+2;
  end loop;
  select count(*) into n from public.teams where turnier_id=t;
  f := privat.format(n);
  if f.gruppen = 0 then
    insert into public.spiele(turnier_id,phase,runde,position,team_a,team_b,reihenfolge)
    select t,'ko',1,1,(array_agg(id))[1],(array_agg(id))[2],1001 from public.teams where turnier_id=t;
    update public.turniere set status='ko' where id=t;
    perform privat.verteile(t);
  else
    update public.turniere set weiter=f.weiter where id=t;
    perform privat.start_gruppen(t, f.gruppen);
  end if;
  return t;
end $$;

create or replace function privat.ergebnis(sid uuid, a int, b int) returns void language plpgsql set search_path = '' as $$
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
  update public.spiele set becher_a=a, becher_b=b where id=sid;
  if s.phase='ko' and not exists (select 1 from public.spiele where turnier_id=s.turnier_id and becher_a is null) then
    update public.turniere set status='fertig' where id=s.turnier_id;
  end if;
  -- Automatischer Start der K.-o.-Runde bei Turnieren aus der Topf-Auslosung
  if s.phase='gruppe' and w is not null and w > 0
     and not exists (select 1 from public.spiele where turnier_id=s.turnier_id and phase='gruppe' and becher_a is null) then
    perform privat.start_ko(s.turnier_id, w);
  else
    perform privat.verteile(s.turnier_id);
  end if;
end $$;

create or replace function public.offen(was text, d jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare neu uuid; namen text[]; t1 text[]; t2 text[]; teamname text;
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
