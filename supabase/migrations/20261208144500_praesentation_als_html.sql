-- Präsentation als HTML statt als Bilder: kleiner, scharf auf jedem Bildschirm und schnell aktualisiert.
-- Folien (ohne Sprechernotizen) und das gemeinsame CSS liegen nur hier, nicht im öffentlichen Repo.
drop function if exists public.praesentation_pdf();
drop table if exists privat.praesentation_folien;
alter table privat.praesentation drop column if exists pdf;
alter table privat.praesentation add column if not exists css text not null default '';
alter table privat.praesentation add column if not exists folien jsonb not null default '[]'::jsonb;

create or replace function public.praesentation()
 returns jsonb language plpgsql stable security definer set search_path to ''
as $$
declare p privat.praesentation;
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  select * into p from privat.praesentation where id = 1;
  if p.id is null then return jsonb_build_object('ok',true,'titel',null); end if;
  return jsonb_build_object('ok',true,'titel',p.titel,'stand',p.stand,'css',p.css,'folien',p.folien);
end $$;

revoke all on function public.praesentation() from public, anon;
grant execute on function public.praesentation() to authenticated;
