-- Aenderungsprotokoll fuer Turniere (oeffentlich lesbar)
create table public.verlauf (
  id bigint generated always as identity primary key,
  zeit timestamptz not null default now(),
  turnier_id uuid not null references public.turniere on delete cascade,
  text text not null
);
create index on public.verlauf (turnier_id, zeit desc);
alter table public.verlauf enable row level security;
create policy lesen on public.verlauf for select to anon, authenticated using (true);
revoke all on public.verlauf from anon, authenticated;
grant select on public.verlauf to anon, authenticated;
alter publication supabase_realtime add table public.verlauf;

create or replace function public.offen(was text, d jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare neu uuid; namen text[]; t1 text[]; t2 text[]; teamname text; s public.spiele; alt public.teams;
  na text; nb text; st_vorher text; st_nachher text; runde text;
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
      insert into public.verlauf(turnier_id, text)
      select neu, format('Ausgelost: %s Teams%s', count(*), case when max(gruppe) is null then '' else format(' in %s %s', max(gruppe), case when max(gruppe)=1 then 'Gruppe' else 'Gruppen' end) end)
      from public.teams where turnier_id = neu;
    when 'ergebnis' then
      select * into s from public.spiele where id = (d->>'spiel_id')::uuid;
      if s.id is null then raise exception 'Spiel nicht gefunden'; end if;
      select status into st_vorher from public.turniere where id = s.turnier_id;
      perform privat.ergebnis(s.id, (d->>'a')::int, (d->>'b')::int);
      select name into na from public.teams where id = s.team_a;
      select name into nb from public.teams where id = s.team_b;
      runde := case when s.phase = 'gruppe' then format('Gruppe %s', substr('ABCD', s.gruppe, 1)) else 'K.-o.-Runde' end;
      insert into public.verlauf(turnier_id, text) values (s.turnier_id,
        case when s.becher_a is null then format('%s: %s %s : %s %s', runde, na, d->>'a', d->>'b', nb)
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
end $$;

-- Ewige Sieger (Flunkyball, Beerpong u. a.), oeffentlich lesbar, Pflege durch Admins
create table public.sieger (
  id uuid primary key default gen_random_uuid(),
  wettbewerb text not null,
  datum date not null,
  treffen text not null default '',
  sieger text not null,
  created_at timestamptz not null default now()
);
alter table public.sieger enable row level security;
create policy lesen on public.sieger for select to anon, authenticated using (true);
revoke all on public.sieger from anon, authenticated;
grant select on public.sieger to anon, authenticated;

insert into public.sieger (wettbewerb, datum, treffen, sieger) values
  ('Flunkyball', '2023-05-28', 'Festival ohne Bands', '[Name entfernt]'),
  ('Flunkyball', '2023-10-01', 'Camping Dörpen', '[Name entfernt]');

create function public.sieger_setzen(d jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.ist_mitglied(true) then return jsonb_build_object('ok',false,'fehler','Nur für Admins'); end if;
  if d ? 'loeschen' then
    delete from public.sieger where id = (d->>'loeschen')::uuid;
  else
    if coalesce(trim(d->>'wettbewerb'),'') = '' or coalesce(trim(d->>'sieger'),'') = '' or (d->>'datum') is null then
      return jsonb_build_object('ok',false,'fehler','Wettbewerb, Datum und Sieger ausfüllen'); end if;
    insert into public.sieger (wettbewerb, datum, treffen, sieger)
    values (left(trim(d->>'wettbewerb'),40), (d->>'datum')::date, left(trim(coalesce(d->>'treffen','')),60), left(trim(d->>'sieger'),80));
  end if;
  return jsonb_build_object('ok',true);
exception when others then return jsonb_build_object('ok',false,'fehler',sqlerrm);
end $$;

create function public.turnier_loeschen(id uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.ist_mitglied(true) then return jsonb_build_object('ok',false,'fehler','Nur für Admins'); end if;
  delete from public.turniere t where t.id = turnier_loeschen.id;
  return jsonb_build_object('ok',true);
end $$;

revoke all on function public.sieger_setzen(jsonb), public.turnier_loeschen(uuid) from public, anon;
grant execute on function public.sieger_setzen(jsonb), public.turnier_loeschen(uuid) to authenticated;
