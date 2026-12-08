-- Inhalte der Seite (Termine, Orte, Chronik, Pläne, Regeln) liegen nicht mehr im öffentlichen Code, sondern hier.
-- Nur freigeschaltete Mitglieder können sie lesen, der Vorstand kann sie ändern. Die Daten selbst stehen nicht in dieser Datei.
create table if not exists privat.inhalte (
  schluessel text primary key,
  daten jsonb not null,
  geaendert timestamptz not null default now()
);
alter table privat.inhalte enable row level security;

create or replace function public.inhalte_laden()
 returns jsonb language plpgsql stable security definer set search_path to ''
as $$
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  return jsonb_build_object('ok',true,'inhalte',coalesce((select jsonb_object_agg(i.schluessel, i.daten) from privat.inhalte i),'{}'::jsonb));
end $$;

create or replace function public.inhalt_speichern(schluessel text, daten jsonb)
 returns jsonb language plpgsql security definer set search_path to ''
as $$
begin
  if not public.ist_mitglied(true) then return jsonb_build_object('ok',false,'fehler','Nur für den Vorstand'); end if;
  insert into privat.inhalte as i (schluessel, daten) values (inhalt_speichern.schluessel, inhalt_speichern.daten)
  on conflict (schluessel) do update set daten = excluded.daten, geaendert = now();
  return jsonb_build_object('ok',true);
end $$;

revoke all on function public.inhalte_laden(), public.inhalt_speichern(text, jsonb) from public, anon;
grant execute on function public.inhalte_laden(), public.inhalt_speichern(text, jsonb) to authenticated;
