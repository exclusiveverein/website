-- Anwesenheit: dritter Zustand „vielleicht“ je Tag, dazu die Liste aller Treffen mit Einträgen (frühere Listen bleiben gespeichert).
-- Angewendet am 09.12.2026; Funktionsrümpfe wie in der Datenbank. Der Log-Trigger wird nur im Anwesenheits-Zweig ersetzt.
alter table privat.anwesenheit add column if not exists vielleicht date[] not null default '{}';

create or replace function public.anwesenheit_laden(gt text)
 returns jsonb language plpgsql stable security definer set search_path to ''
as $function$
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  return jsonb_build_object('ok',true,'admin',public.ist_mitglied(true),
    'liste',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'name',a.name,'tage',a.tage,'vielleicht',a.vielleicht) order by a.id)
      from privat.anwesenheit a where a.gt = anwesenheit_laden.gt),'[]'::jsonb),
    'treffen',coalesce((select jsonb_agg(jsonb_build_object('gt',x.gt,'anzahl',x.n) order by x.gt desc)
      from (select a.gt, count(*) n from privat.anwesenheit a group by a.gt) x),'[]'::jsonb));
end $function$;

-- tag: d.stand = 'da' | 'vielleicht' | 'nein' (alt: d.da true/false)
create or replace function public.anwesenheit_aktion(was text, d jsonb)
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare t date; st text;
begin
  if not public.ist_mitglied(true) then return jsonb_build_object('ok',false,'fehler','Nur der Vorstand kann die Liste bearbeiten'); end if;
  case was
  when 'neu' then
    if coalesce(trim(d->>'name'),'') = '' then return jsonb_build_object('ok',false,'fehler','Name fehlt'); end if;
    insert into privat.anwesenheit (gt, name, tage) values (d->>'gt', left(trim(d->>'name'),40),
      coalesce((select array_agg(x::date) from jsonb_array_elements_text(coalesce(d->'tage','[]'::jsonb)) x), '{}'));
  when 'tag' then
    t := (d->>'tag')::date;
    st := coalesce(d->>'stand', case when (d->>'da')::boolean then 'da' else 'nein' end);
    if st not in ('da','vielleicht','nein') then return jsonb_build_object('ok',false,'fehler','Unbekannter Stand'); end if;
    update privat.anwesenheit a set
        tage = case when st = 'da' then (select array_agg(distinct x order by x) from unnest(a.tage || t) x) else array_remove(a.tage, t) end,
        vielleicht = case when st = 'vielleicht' then (select array_agg(distinct x order by x) from unnest(a.vielleicht || t) x) else array_remove(a.vielleicht, t) end,
        geaendert = now()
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

-- Log-Text für geänderte Tage: „da am …, vielleicht am …, nicht da am …“
create or replace function privat.log_anwesenheit_tage(alt_da date[], alt_vlt date[], neu_da date[], neu_vlt date[])
returns text language sql immutable set search_path to '' as $$
  select coalesce(nullif(concat_ws(', ',
    case when cardinality(x.da) > 0 then 'da am ' || privat.log_tage(x.da) end,
    case when cardinality(x.vlt) > 0 then 'vielleicht am ' || privat.log_tage(x.vlt) end,
    case when cardinality(x.nein) > 0 then 'nicht da am ' || privat.log_tage(x.nein) end), ''), 'Tage geändert')
  from (select
    array(select unnest(neu_da) except select unnest(alt_da)) da,
    array(select unnest(neu_vlt) except select unnest(alt_vlt)) vlt,
    array(select unnest(alt_da || alt_vlt) except select unnest(neu_da || neu_vlt)) nein) x
$$;

-- Im Log-Trigger nur den Anwesenheits-Zweig austauschen
do $$
declare src text; alt text := $a$      plus := array(select unnest(new.tage) except select unnest(old.tage));
      minus := array(select unnest(old.tage) except select unnest(new.tage));
      t := format('%s: %s', r->>'name', concat_ws(', ',
        case when cardinality(plus) > 0 then 'da am ' || privat.log_tage(plus) end,
        case when cardinality(minus) > 0 then 'nicht da am ' || privat.log_tage(minus) end));$a$;
begin
  select pg_get_functiondef('privat.log_trigger'::regproc) into src;
  if position(alt in src) = 0 then raise exception 'log_trigger: Anwesenheits-Zweig nicht gefunden'; end if;
  execute replace(src, alt, $n$      t := format('%s: %s', r->>'name', privat.log_anwesenheit_tage(old.tage, old.vielleicht, new.tage, new.vielleicht));$n$);
end $$;
