-- Gruppen von Leuten, die nicht zusammen in ein Team sollen (je Eintrag eine kommagetrennte Liste)
alter table public.topf_entwurf add column if not exists getrennt text[] not null default '{}';

drop function if exists public.topf_entwurf_speichern(text, text, text[], text[]);
create or replace function public.topf_entwurf_speichern(gt text, spiel text, topf1 text[], topf2 text[], getrennt text[] default '{}')
 returns jsonb language plpgsql security definer set search_path to ''
as $$
begin
  if coalesce(array_length(topf1,1),0) + coalesce(array_length(topf2,1),0) > 64 or coalesce(array_length(getrennt,1),0) > 32 then
    return jsonb_build_object('ok',false,'fehler','Zu viele Einträge'); end if;
  insert into public.topf_entwurf as e (gt, spiel, topf1, topf2, getrennt)
  values (topf_entwurf_speichern.gt, topf_entwurf_speichern.spiel,
    (select coalesce(array_agg(left(trim(x),30)),'{}') from unnest(topf_entwurf_speichern.topf1) x where trim(x) <> ''),
    (select coalesce(array_agg(left(trim(x),30)),'{}') from unnest(topf_entwurf_speichern.topf2) x where trim(x) <> ''),
    (select coalesce(array_agg(left(trim(x),200)),'{}') from unnest(coalesce(topf_entwurf_speichern.getrennt,'{}')) x where trim(x) <> ''))
  on conflict (gt, spiel) do update set topf1 = excluded.topf1, topf2 = excluded.topf2, getrennt = excluded.getrennt, geaendert = now();
  return jsonb_build_object('ok',true);
exception when others then return jsonb_build_object('ok',false,'fehler',sqlerrm);
end $$;
grant execute on function public.topf_entwurf_speichern(text, text, text[], text[], text[]) to anon, authenticated;
