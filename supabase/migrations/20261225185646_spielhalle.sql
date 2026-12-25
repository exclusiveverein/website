-- Spielhalle: Bestenliste je Spiel. Einträge nur über RPC und nur für freigeschaltete Mitglieder, kein Log (Spielstände).
create table privat.spielhalle (
  id bigint generated always as identity primary key,
  spiel text not null check (spiel in ('kisten', 'tennis', 'heimweg', 'ausbruch', 'wespen', 'keller')),
  user_id uuid not null,
  punkte integer not null check (punkte between 0 and 10000000),
  erstellt timestamptz not null default now()
);
create index spielhalle_spiel_punkte on privat.spielhalle (spiel, punkte desc);
alter table privat.spielhalle enable row level security;

-- Punkte eintragen; höchstens ein Eintrag alle 5 Sekunden je Person. Gibt den Platz (beste Wertung je Person) zurück.
create or replace function public.spielhalle_eintragen(spiel text, punkte integer) returns jsonb language plpgsql security definer set search_path to '' as $$
declare platz integer;
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok', false, 'fehler', 'Nur für Mitglieder'); end if;
  if spielhalle_eintragen.spiel not in ('kisten', 'tennis', 'heimweg', 'ausbruch', 'wespen', 'keller') then return jsonb_build_object('ok', false, 'fehler', 'Unbekanntes Spiel'); end if;
  if spielhalle_eintragen.punkte is null or spielhalle_eintragen.punkte < 0 or spielhalle_eintragen.punkte > 10000000 then return jsonb_build_object('ok', false, 'fehler', 'Ungültige Punkte'); end if;
  if exists (select 1 from privat.spielhalle s where s.user_id = auth.uid() and s.erstellt > now() - interval '5 seconds') then
    return jsonb_build_object('ok', false, 'fehler', 'Gerade erst eingetragen, kurz warten');
  end if;
  insert into privat.spielhalle (spiel, user_id, punkte) values (spielhalle_eintragen.spiel, auth.uid(), spielhalle_eintragen.punkte);
  select count(*) + 1 into platz from (
    select s.user_id, max(s.punkte) m from privat.spielhalle s where s.spiel = spielhalle_eintragen.spiel group by s.user_id
  ) b where b.m > spielhalle_eintragen.punkte;
  return jsonb_build_object('ok', true, 'platz', platz);
end $$;

-- Je Spiel die zehn besten Personen mit ihrem Bestwert und Spitznamen.
create or replace function public.spielhalle_bestenliste() returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok', false, 'fehler', 'Nur für Mitglieder'); end if;
  return jsonb_build_object('ok', true, 'ich', auth.uid(), 'liste', coalesce((
    select jsonb_object_agg(spiel, eintraege) from (
      select b.spiel, jsonb_agg(jsonb_build_object('name', coalesce(m.name, 'Unbekannt'), 'punkte', b.best, 'ich', b.user_id = auth.uid()) order by b.best desc) eintraege
      from (
        select s.spiel, s.user_id, max(s.punkte) best, row_number() over (partition by s.spiel order by max(s.punkte) desc) nr
        from privat.spielhalle s group by s.spiel, s.user_id
      ) b
      left join privat.mitglieder m on m.user_id = b.user_id
      where b.nr <= 10
      group by b.spiel
    ) x), '{}'::jsonb));
end $$;

revoke all on function public.spielhalle_eintragen(text, integer), public.spielhalle_bestenliste() from public, anon;
grant execute on function public.spielhalle_eintragen(text, integer), public.spielhalle_bestenliste() to authenticated;
