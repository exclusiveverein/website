-- TeamSpeak-Zugang nur für freigeschaltete Mitglieder; Werte werden separat gesetzt, nicht im Repo
alter table privat.config add column teamspeak jsonb;

create or replace function public.mitglieder_inhalt() returns jsonb language plpgsql security definer set search_path = '' as $$
declare m privat.mitglieder := privat.ich();
begin
  if m.status is distinct from 'aktiv' then return jsonb_build_object('ok',false,'fehler','Noch nicht freigeschaltet'); end if;
  return jsonb_build_object('ok',true,
    'text',(select i.text from privat.intern i where i.id=1),
    'schluessel',(select c.dokument_schluessel from privat.config c where c.id=1),
    'teamspeak',(select c.teamspeak from privat.config c where c.id=1),
    'liste',(select coalesce(jsonb_agg(jsonb_build_object('datei',d.datei,'titel',d.titel,'gruppe',d.gruppe) order by d.gruppe desc, d.reihenfolge),'[]') from privat.dokumente d));
end $$;
