create extension if not exists pgcrypto with schema extensions;

create table public.turniere (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  datum date not null default current_date,
  tische int not null default 1 check (tische between 1 and 8),
  status text not null default 'anmeldung' check (status in ('anmeldung','gruppen','ko','fertig')),
  created_at timestamptz not null default now()
);
create table public.teams (
  id uuid primary key default gen_random_uuid(),
  turnier_id uuid not null references public.turniere on delete cascade,
  name text not null,
  spieler1 text not null,
  spieler2 text not null,
  gruppe int,
  los double precision not null default random()
);
create unique index teams_name on public.teams (turnier_id, lower(name));
create table public.spiele (
  id uuid primary key default gen_random_uuid(),
  turnier_id uuid not null references public.turniere on delete cascade,
  phase text not null check (phase in ('gruppe','ko')),
  gruppe int,
  runde int not null,
  position int not null,
  team_a uuid references public.teams on delete cascade,
  team_b uuid references public.teams on delete cascade,
  becher_a int,
  becher_b int,
  tisch int,
  reihenfolge int not null
);
create index on public.teams (turnier_id);
create index on public.spiele (turnier_id);

alter table public.turniere enable row level security;
alter table public.teams enable row level security;
alter table public.spiele enable row level security;
create policy lesen on public.turniere for select to anon, authenticated using (true);
create policy lesen on public.teams for select to anon, authenticated using (true);
create policy lesen on public.spiele for select to anon, authenticated using (true);
revoke all on public.turniere, public.teams, public.spiele from anon, authenticated;
grant select on public.turniere, public.teams, public.spiele to anon, authenticated;

create schema if not exists privat;
create table privat.config (id int primary key default 1 check (id=1), pin_hash text not null);
create table privat.fehlversuche (zeit timestamptz not null default now());
alter table privat.config enable row level security;
alter table privat.fehlversuche enable row level security;

-- Tische an die naechsten spielbaren Partien verteilen
create function privat.verteile(t uuid) returns void language plpgsql set search_path = '' as $$
declare s record; frei int; n int;
begin
  select tische into n from public.turniere where id=t;
  for s in select * from public.spiele where turnier_id=t and becher_a is null and tisch is null
      and team_a is not null and team_b is not null order by reihenfolge loop
    select min(g) into frei from generate_series(1,n) g where not exists
      (select 1 from public.spiele x where x.turnier_id=t and x.becher_a is null and x.tisch=g);
    exit when frei is null;
    if not exists (select 1 from public.spiele x where x.turnier_id=t and x.becher_a is null and x.tisch is not null
        and (x.team_a in (s.team_a,s.team_b) or x.team_b in (s.team_a,s.team_b))) then
      update public.spiele set tisch=frei where id=s.id;
    end if;
  end loop;
end $$;

create function privat.start_gruppen(t uuid, anzahl int) returns void language plpgsql set search_path = '' as $$
declare n int; g int; ids uuid[]; m int; r int; i int; a uuid; b uuid;
begin
  select count(*) into n from public.teams where turnier_id=t;
  if anzahl not in (1,2,4) then raise exception 'Nur 1, 2 oder 4 Gruppen'; end if;
  if n < greatest(anzahl*2, 3) then raise exception 'Zu wenige Teams für % Gruppe(n)', anzahl; end if;
  with x as (select id, row_number() over (order by random()) rn from public.teams where turnier_id=t)
  update public.teams tm set gruppe = ((x.rn-1) % anzahl)+1, los=random() from x where tm.id=x.id;
  -- Rundlauf-Verfahren, damit Teams moeglichst gleichmaessig pausieren
  for g in 1..anzahl loop
    select array_agg(id order by los) into ids from public.teams where turnier_id=t and gruppe=g;
    if array_length(ids,1) % 2 = 1 then ids := ids || array[null::uuid]; end if;
    m := array_length(ids,1);
    for r in 1..m-1 loop
      for i in 1..m/2 loop
        a := ids[i]; b := ids[m+1-i];
        if a is not null and b is not null then
          insert into public.spiele(turnier_id,phase,gruppe,runde,position,team_a,team_b,reihenfolge)
          values (t,'gruppe',g,r,i,a,b, r*1000+i*10+g);
        end if;
      end loop;
      ids := array[ids[1], ids[m]] || ids[2:m-1];
    end loop;
  end loop;
  update public.turniere set status='gruppen' where id=t;
  perform privat.verteile(t);
end $$;

create function privat.start_ko(t uuid, weiter int) returns void language plpgsql set search_path = '' as $$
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
      coalesce(sum(e.eigen-e.fremd),0) desc, coalesce(sum(e.eigen),0) desc, tm.los) platz
    from public.teams tm
    left join lateral (
      select case when s.team_a=tm.id then s.becher_a else s.becher_b end eigen,
             case when s.team_a=tm.id then s.becher_b else s.becher_a end fremd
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
  -- Position 0 in der letzten Runde = Spiel um Platz 3
  if runden > 1 then
    insert into public.spiele(turnier_id,phase,runde,position,reihenfolge) values (t,'ko',runden,0,100000+runden*1000);
  end if;
  drop table rang;
  update public.spiele set tisch=null where turnier_id=t and becher_a is null;
  update public.turniere set status='ko' where id=t;
  perform privat.verteile(t);
end $$;

create function privat.ergebnis(sid uuid, a int, b int) returns void language plpgsql set search_path = '' as $$
declare s public.spiele; st text; letzte int; sieger uuid; verlierer uuid; ziel record;
begin
  select * into s from public.spiele where id=sid for update;
  if s.id is null or s.team_a is null or s.team_b is null then raise exception 'Spiel noch nicht spielbar'; end if;
  if a is null or b is null or a<0 or b<0 or a>50 or b>50 or a=b then raise exception 'Ungültiges Ergebnis (kein Unentschieden)'; end if;
  select status into st from public.turniere where id=s.turnier_id;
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
  perform privat.verteile(s.turnier_id);
end $$;

-- Einziger Schreibzugang von aussen
create function public.aktion(pin text, was text, d jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t uuid := (d->>'turnier_id')::uuid; neu uuid;
begin
  if (select count(*) from privat.fehlversuche where zeit > now() - interval '10 minutes') >= 30 then
    return jsonb_build_object('ok',false,'fehler','Zu viele Fehlversuche. Bitte 10 Minuten warten.'); end if;
  if not exists (select 1 from privat.config c where c.pin_hash = extensions.crypt(pin, c.pin_hash)) then
    insert into privat.fehlversuche default values;
    return jsonb_build_object('ok',false,'fehler','Falsche PIN'); end if;
  begin
    case was
    when 'pruefen' then null;
    when 'turnier_neu' then
      insert into public.turniere(name,tische) values (left(trim(d->>'name'),60), (d->>'tische')::int) returning id into neu;
    when 'turnier_loeschen' then delete from public.turniere where id=t;
    when 'team_neu' then
      if not exists (select 1 from public.turniere where id=t and status='anmeldung') then raise exception 'Anmeldung ist geschlossen'; end if;
      if coalesce(trim(d->>'name'),'')='' or coalesce(trim(d->>'spieler1'),'')='' or coalesce(trim(d->>'spieler2'),'')='' then
        raise exception 'Teamname und beide Spieler ausfüllen'; end if;
      insert into public.teams(turnier_id,name,spieler1,spieler2)
      values (t, left(trim(d->>'name'),40), left(trim(d->>'spieler1'),30), left(trim(d->>'spieler2'),30));
    when 'team_loeschen' then
      delete from public.teams tm using public.turniere tu where tm.id=(d->>'team_id')::uuid and tu.id=tm.turnier_id and tu.status='anmeldung';
    when 'start_gruppen' then
      perform 1 from public.turniere where id=t and status='anmeldung' for update;
      if not found then raise exception 'Turnier läuft bereits'; end if;
      perform privat.start_gruppen(t,(d->>'gruppen')::int);
    when 'start_ko' then
      perform 1 from public.turniere where id=t and status='gruppen' for update;
      if not found then raise exception 'Nicht in der Gruppenphase'; end if;
      perform privat.start_ko(t,(d->>'weiter')::int);
    when 'ergebnis' then perform privat.ergebnis((d->>'spiel_id')::uuid,(d->>'a')::int,(d->>'b')::int);
    else raise exception 'Unbekannte Aktion';
    end case;
  exception
    when unique_violation then return jsonb_build_object('ok',false,'fehler','Diesen Teamnamen gibt es schon');
    when others then return jsonb_build_object('ok',false,'fehler',sqlerrm);
  end;
  return jsonb_build_object('ok',true,'id',neu);
end $$;
revoke all on function public.aktion(text,text,jsonb) from public;
grant execute on function public.aktion(text,text,jsonb) to anon, authenticated;

alter publication supabase_realtime add table public.turniere, public.teams, public.spiele;
