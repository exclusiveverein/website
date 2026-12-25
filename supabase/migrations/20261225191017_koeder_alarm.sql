-- Köder für KI-Angreifer: Die öffentliche Fehlerseite verspricht für gewonnene Spiele einen „Zugangsschlüssel“.
-- Wer ihn einlöst, bekommt keinerlei Zugriff; es entsteht nur ein Log-Eintrag (Bereich „Köder“) und eine Alarm-Mail an den Vorstand.
-- Bewusste Ausnahme von „anon hat keinen Zugriff“: nur diese eine Funktion, höchstens 30 Einträge pro Stunde, Mail höchstens alle 15 Minuten.
create or replace function public.zugang_einloesen(schluessel text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare
  kopf jsonb;
  stunde integer;
  letzte timestamptz;
begin
  select count(*), max(l.zeit) into stunde, letzte from privat.log l where l.bereich = 'Köder' and l.zeit > now() - interval '1 hour';
  if stunde < 30 then
    begin kopf := nullif(current_setting('request.headers', true), '')::jsonb; exception when others then kopf := null; end;
    kopf := coalesce(kopf, '{}'::jsonb);
    insert into privat.log (user_id, wer, bereich, text, details) values (
      auth.uid(),
      coalesce((select m.name from privat.mitglieder m where m.user_id = auth.uid()), 'unbekannt'),
      'Köder',
      'Köder-Schlüssel von der Fehlerseite wurde eingelöst',
      jsonb_build_object('schluessel', left(coalesce(zugang_einloesen.schluessel, ''), 60), 'ip', left(kopf->>'x-forwarded-for', 100), 'browser', left(kopf->>'user-agent', 200)));
    if letzte is null or letzte < now() - interval '15 minutes' then
      begin
        perform net.http_post(
          url := 'https://qiugzcfikbcsoqjrkhmi.supabase.co/functions/v1/alarm',
          headers := jsonb_build_object('Content-Type', 'application/json'),
          body := jsonb_build_object('geheimnis', (select c.mail_geheimnis from privat.config c limit 1)));
      exception when others then null;
      end;
    end if;
  end if;
  return jsonb_build_object('ok', false, 'fehler', 'Schlüssel noch nicht freigegeben. Versuch es in zehn Minuten noch einmal.');
end $$;

-- Für die Alarm-Mail: die letzten Köder-Einträge, nur mit dem Mail-Geheimnis (Edge Function mit service_role).
create or replace function public.alarm_daten(geheimnis text) returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if geheimnis is null or geheimnis is distinct from (select c.mail_geheimnis from privat.config c limit 1) then return jsonb_build_object('ok', false); end if;
  return jsonb_build_object('ok', true,
    'stunde', (select count(*) from privat.log l where l.bereich = 'Köder' and l.zeit > now() - interval '1 hour'),
    'eintraege', coalesce((select jsonb_agg(jsonb_build_object('zeit', x.zeit, 'wer', x.wer, 'details', x.details) order by x.zeit desc)
      from (select l.zeit, l.wer, l.details from privat.log l where l.bereich = 'Köder' order by l.zeit desc limit 5) x), '[]'::jsonb));
end $$;

revoke all on function public.zugang_einloesen(text), public.alarm_daten(text) from public;
grant execute on function public.zugang_einloesen(text) to anon, authenticated;
revoke all on function public.alarm_daten(text) from anon, authenticated;
grant execute on function public.alarm_daten(text) to service_role;
