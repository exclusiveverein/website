-- Spielhalle: Schwierigkeitsstufen leicht, mittel, schwer, jede mit eigener Bestenliste.
alter table privat.spielhalle add column stufe text not null default 'mittel' check (stufe in ('leicht', 'mittel', 'schwer'));

-- Punkte mit Stufe eintragen (ersetzt spielhalle_eintragen, das für alte Seiten weiter mit „mittel“ funktioniert).
create or replace function public.spielhalle_punkte(spiel text, stufe text, punkte integer) returns jsonb language plpgsql security definer set search_path to '' as $$
declare platz integer;
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok', false, 'fehler', 'Nur für Mitglieder'); end if;
  if spielhalle_punkte.spiel not in ('kisten', 'tennis', 'heimweg', 'ausbruch', 'wespen', 'keller') then return jsonb_build_object('ok', false, 'fehler', 'Unbekanntes Spiel'); end if;
  if spielhalle_punkte.stufe not in ('leicht', 'mittel', 'schwer') then return jsonb_build_object('ok', false, 'fehler', 'Unbekannte Stufe'); end if;
  if spielhalle_punkte.punkte is null or spielhalle_punkte.punkte < 0 or spielhalle_punkte.punkte > 10000000 then return jsonb_build_object('ok', false, 'fehler', 'Ungültige Punkte'); end if;
  if exists (select 1 from privat.spielhalle s where s.user_id = auth.uid() and s.erstellt > now() - interval '5 seconds') then
    return jsonb_build_object('ok', false, 'fehler', 'Gerade erst eingetragen, kurz warten');
  end if;
  insert into privat.spielhalle (spiel, stufe, user_id, punkte) values (spielhalle_punkte.spiel, spielhalle_punkte.stufe, auth.uid(), spielhalle_punkte.punkte);
  select count(*) + 1 into platz from (
    select s.user_id, max(s.punkte) m from privat.spielhalle s where s.spiel = spielhalle_punkte.spiel and s.stufe = spielhalle_punkte.stufe group by s.user_id
  ) b where b.m > spielhalle_punkte.punkte;
  return jsonb_build_object('ok', true, 'platz', platz);
end $$;

-- Bestenliste: Schlüssel „spiel:stufe“, je die zehn besten Personen.
create or replace function public.spielhalle_bestenliste() returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok', false, 'fehler', 'Nur für Mitglieder'); end if;
  return jsonb_build_object('ok', true, 'ich', auth.uid(), 'liste', coalesce((
    select jsonb_object_agg(schluessel, eintraege) from (
      select b.spiel || ':' || b.stufe schluessel,
        jsonb_agg(jsonb_build_object('name', coalesce(m.name, 'Unbekannt'), 'punkte', b.best, 'ich', b.user_id = auth.uid()) order by b.best desc) eintraege
      from (
        select s.spiel, s.stufe, s.user_id, max(s.punkte) best, row_number() over (partition by s.spiel, s.stufe order by max(s.punkte) desc) nr
        from privat.spielhalle s group by s.spiel, s.stufe, s.user_id
      ) b
      left join privat.mitglieder m on m.user_id = b.user_id
      where b.nr <= 10
      group by b.spiel, b.stufe
    ) x), '{}'::jsonb));
end $$;

revoke all on function public.spielhalle_punkte(text, text, integer) from public, anon;
grant execute on function public.spielhalle_punkte(text, text, integer) to authenticated;
