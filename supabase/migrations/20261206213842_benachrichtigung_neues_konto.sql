-- Benachrichtigung bei neuen Konten: Zähler für den Vorstand und E-Mail über die Edge Function „neues-konto“
create extension if not exists pg_net with schema extensions;

alter table privat.config add column if not exists mail_geheimnis text;
update privat.config set mail_geheimnis = encode(extensions.gen_random_bytes(24), 'hex') where mail_geheimnis is null;

-- Zahl der wartenden Konten, nur für den Vorstand (sonst 0)
create or replace function public.wartende_anzahl()
 returns integer language sql stable security definer set search_path to ''
as $$ select case when public.ist_mitglied(true) then (select count(*)::int from privat.mitglieder where status = 'wartend') else 0 end $$;
revoke all on function public.wartende_anzahl() from public, anon;
grant execute on function public.wartende_anzahl() to authenticated;

-- Liefert der Edge Function Name und E-Mail, nur mit dem Geheimnis aus privat.config
create or replace function public.mail_neues_konto(geheimnis text, uid uuid)
 returns jsonb language plpgsql stable security definer set search_path to ''
as $$
begin
  if geheimnis is null or geheimnis is distinct from (select c.mail_geheimnis from privat.config c limit 1) then
    return jsonb_build_object('ok', false); end if;
  return (select jsonb_build_object('ok', true, 'name', m.name, 'email', u.email, 'wartend', (select count(*) from privat.mitglieder where status = 'wartend'))
          from privat.mitglieder m join auth.users u on u.id = m.user_id where m.user_id = uid);
end $$;
revoke all on function public.mail_neues_konto(text, uuid) from public, anon, authenticated;
grant execute on function public.mail_neues_konto(text, uuid) to service_role;

-- Nach jeder Registrierung die Edge Function anstoßen. Fehler dürfen die Registrierung nie verhindern.
create or replace function privat.neues_konto_melden() returns trigger language plpgsql security definer set search_path to ''
as $$
begin
  if new.status = 'wartend' then
    begin
      perform net.http_post(
        url := 'https://qiugzcfikbcsoqjrkhmi.supabase.co/functions/v1/neues-konto',
        headers := jsonb_build_object('Content-Type', 'application/json'),
        body := jsonb_build_object('geheimnis', (select c.mail_geheimnis from privat.config c limit 1), 'uid', new.user_id));
    exception when others then null;
    end;
  end if;
  return null;
end $$;
drop trigger if exists neues_konto_melden on privat.mitglieder;
create trigger neues_konto_melden after insert on privat.mitglieder for each row execute function privat.neues_konto_melden();
