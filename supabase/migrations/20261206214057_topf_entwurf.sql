-- Vorab gefüllte Töpfe je GT und Spiel, bevor ausgelost wird
create table if not exists public.topf_entwurf (
  gt text not null check (gt ~ '^\d{4}-\d$'),
  spiel text not null check (spiel in ('beerpong','flunkyball')),
  topf1 text[] not null default '{}',
  topf2 text[] not null default '{}',
  geaendert timestamptz not null default now(),
  primary key (gt, spiel)
);
alter table public.topf_entwurf enable row level security;
create policy "entwurf lesen" on public.topf_entwurf for select using (true);

create or replace function public.topf_entwurf_speichern(gt text, spiel text, topf1 text[], topf2 text[])
 returns jsonb language plpgsql security definer set search_path to ''
as $$
begin
  if coalesce(array_length(topf1,1),0) + coalesce(array_length(topf2,1),0) > 64 then
    return jsonb_build_object('ok',false,'fehler','Zu viele Namen'); end if;
  insert into public.topf_entwurf as e (gt, spiel, topf1, topf2)
  values (topf_entwurf_speichern.gt, topf_entwurf_speichern.spiel,
    (select coalesce(array_agg(left(trim(x),30)),'{}') from unnest(topf_entwurf_speichern.topf1) x where trim(x) <> ''),
    (select coalesce(array_agg(left(trim(x),30)),'{}') from unnest(topf_entwurf_speichern.topf2) x where trim(x) <> ''))
  on conflict (gt, spiel) do update set topf1 = excluded.topf1, topf2 = excluded.topf2, geaendert = now();
  return jsonb_build_object('ok',true);
exception when others then return jsonb_build_object('ok',false,'fehler',sqlerrm);
end $$;
grant execute on function public.topf_entwurf_speichern(text, text, text[], text[]) to anon, authenticated;

-- Die Namen für Silvester 2026 wurden direkt in der Datenbank eingetragen, nicht hier (öffentliches Repo).
