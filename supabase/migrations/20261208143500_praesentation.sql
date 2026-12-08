-- Aktuelle Präsentation (z. B. zur Jahreshauptversammlung) im Mitgliederbereich.
-- Folien als Bilder und das PDF liegen nur hier, nicht im öffentlichen Repo. Nur freigeschaltete Mitglieder lesen sie.
-- Die Dateien selbst stehen nicht in dieser Datei, sie werden per SQL eingespielt.
create table if not exists privat.praesentation (
  id smallint primary key default 1 check (id = 1),
  titel text not null,
  stand timestamptz not null default now(),
  pdf bytea
);
create table if not exists privat.praesentation_folien (
  nr int primary key,
  bild bytea not null,
  mime text not null default 'image/webp'
);
alter table privat.praesentation enable row level security;
alter table privat.praesentation_folien enable row level security;

create or replace function public.praesentation()
 returns jsonb language plpgsql stable security definer set search_path to ''
as $$
declare p privat.praesentation;
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  select * into p from privat.praesentation where id = 1;
  if p.id is null then return jsonb_build_object('ok',true,'titel',null); end if;
  return jsonb_build_object('ok',true,'titel',p.titel,'stand',p.stand,'pdf',p.pdf is not null,
    'folien',coalesce((select jsonb_agg('data:' || f.mime || ';base64,' || replace(encode(f.bild,'base64'), E'\n', '') order by f.nr) from privat.praesentation_folien f),'[]'::jsonb));
end $$;

create or replace function public.praesentation_pdf()
 returns jsonb language plpgsql stable security definer set search_path to ''
as $$
declare p privat.praesentation;
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  select * into p from privat.praesentation where id = 1;
  if p.pdf is null then return jsonb_build_object('ok',false,'fehler','Kein PDF vorhanden'); end if;
  return jsonb_build_object('ok',true,'titel',p.titel,'pdf',replace(encode(p.pdf,'base64'), E'\n', ''));
end $$;

revoke all on function public.praesentation(), public.praesentation_pdf() from public, anon;
grant execute on function public.praesentation(), public.praesentation_pdf() to authenticated;
