-- Anwesenheitsliste je GT: wer ist an welchem Tag da. Alle freigeschalteten Mitglieder dürfen bearbeiten.
create table if not exists privat.anwesenheit (
  id bigint generated always as identity primary key,
  gt text not null check (gt ~ '^\d{4}-\d$'),
  name text not null check (char_length(name) between 1 and 40),
  tage date[] not null default '{}',
  geaendert timestamptz not null default now()
);
create unique index if not exists anwesenheit_name on privat.anwesenheit (gt, lower(name));
alter table privat.anwesenheit enable row level security;

create or replace function public.anwesenheit_laden(gt text)
 returns jsonb language plpgsql stable security definer set search_path to ''
as $$
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  return jsonb_build_object('ok',true,'liste',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'name',a.name,'tage',a.tage) order by a.id)
    from privat.anwesenheit a where a.gt = anwesenheit_laden.gt),'[]'::jsonb));
end $$;

create or replace function public.anwesenheit_aktion(was text, d jsonb)
 returns jsonb language plpgsql security definer set search_path to ''
as $$
declare t date;
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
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
end $$;

revoke all on function public.anwesenheit_laden(text), public.anwesenheit_aktion(text, jsonb) from public, anon;
grant execute on function public.anwesenheit_laden(text), public.anwesenheit_aktion(text, jsonb) to authenticated;
