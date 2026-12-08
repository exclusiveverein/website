-- Anwesenheitsliste: bearbeiten (Namen anlegen, Tage an- und abhaken, umbenennen, löschen) nur noch der Vorstand.
-- Lesen weiterhin alle freigeschalteten Mitglieder; anwesenheit_laden meldet, ob bearbeitet werden darf.
create or replace function public.anwesenheit_laden(gt text)
 returns jsonb language plpgsql stable security definer set search_path to ''
as $function$
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  return jsonb_build_object('ok',true,'admin',public.ist_mitglied(true),'liste',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'name',a.name,'tage',a.tage) order by a.id)
    from privat.anwesenheit a where a.gt = anwesenheit_laden.gt),'[]'::jsonb));
end $function$;

create or replace function public.anwesenheit_aktion(was text, d jsonb)
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare t date;
begin
  if not public.ist_mitglied(true) then return jsonb_build_object('ok',false,'fehler','Nur der Vorstand kann die Liste bearbeiten'); end if;
  case was
  when 'neu' then
    if coalesce(trim(d->>'name'),'') = '' then return jsonb_build_object('ok',false,'fehler','Name fehlt'); end if;
    insert into privat.anwesenheit (gt, name, tage) values (d->>'gt', left(trim(d->>'name'),40),
      coalesce((select array_agg(x::date) from jsonb_array_elements_text(coalesce(d->'tage','[]'::jsonb)) x), '{}'));
  when 'tag' then
    t := (d->>'tag')::date;
    update privat.anwesenheit a set tage = case when (d->>'da')::boolean
        then (select array_agg(distinct x order by x) from unnest(a.tage || t) x)
        else array_remove(a.tage, t) end, geaendert = now()
      where a.id = (d->>'id')::bigint;
  when 'umbenennen' then
    if coalesce(trim(d->>'name'),'') = '' then return jsonb_build_object('ok',false,'fehler','Name fehlt'); end if;
    update privat.anwesenheit a set name = left(trim(d->>'name'),40), geaendert = now() where a.id = (d->>'id')::bigint;
  when 'loeschen' then
    delete from privat.anwesenheit a where a.id = (d->>'id')::bigint;
  else return jsonb_build_object('ok',false,'fehler','Unbekannte Aktion');
  end case;
  return jsonb_build_object('ok',true);
exception
  when unique_violation then return jsonb_build_object('ok',false,'fehler','Den Namen gibt es schon');
  when others then return jsonb_build_object('ok',false,'fehler',sqlerrm);
end $function$;
