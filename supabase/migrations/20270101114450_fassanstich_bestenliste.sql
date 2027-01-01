-- Fass anstechen (Minispiel auf der Startseite) trägt seine Serie in dieselbe Bestenliste ein wie die Spielhalle,
-- als Spiel 'fassanstich' mit Stufe 'mittel'. Mehr als 200 Treffer in Folge sind nicht erreichbar.
create or replace function public.spielhalle_punkte(spiel text, stufe text, punkte integer) returns jsonb language plpgsql security definer set search_path to '' as $function$
declare platz integer;
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok', false, 'fehler', 'Nur für Mitglieder'); end if;
  if spielhalle_punkte.spiel not in ('kisten', 'tennis', 'heimweg', 'ausbruch', 'wespen', 'keller', 'fassanstich') then return jsonb_build_object('ok', false, 'fehler', 'Unbekanntes Spiel'); end if;
  if spielhalle_punkte.stufe not in ('leicht', 'mittel', 'schwer') then return jsonb_build_object('ok', false, 'fehler', 'Unbekannte Stufe'); end if;
  if spielhalle_punkte.punkte is null or spielhalle_punkte.punkte < 0 or spielhalle_punkte.punkte > 10000000 then return jsonb_build_object('ok', false, 'fehler', 'Ungültige Punkte'); end if;
  if spielhalle_punkte.spiel = 'fassanstich' and (spielhalle_punkte.stufe <> 'mittel' or spielhalle_punkte.punkte > 200) then return jsonb_build_object('ok', false, 'fehler', 'Ungültige Punkte'); end if;
  if exists (select 1 from privat.spielhalle s where s.user_id = auth.uid() and s.erstellt > now() - interval '5 seconds') then
    return jsonb_build_object('ok', false, 'fehler', 'Gerade erst eingetragen, kurz warten');
  end if;
  insert into privat.spielhalle (spiel, stufe, user_id, punkte) values (spielhalle_punkte.spiel, spielhalle_punkte.stufe, auth.uid(), spielhalle_punkte.punkte);
  select count(*) + 1 into platz from (
    select s.user_id, max(s.punkte) m from privat.spielhalle s where s.spiel = spielhalle_punkte.spiel and s.stufe = spielhalle_punkte.stufe group by s.user_id
  ) b where b.m > spielhalle_punkte.punkte;
  return jsonb_build_object('ok', true, 'platz', platz);
end $function$;
