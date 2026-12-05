-- Dokumente liegen verschluesselt (AES-GCM) im oeffentlichen Repo.
-- Der Schluessel liegt nur hier und wird nach Passwortpruefung ausgegeben.
drop function public.dokument(text,text);
drop table privat.dokumente;
create table privat.dokumente (
  datei text primary key,
  titel text not null,
  reihenfolge int not null default 0
);
alter table privat.dokumente enable row level security;
alter table privat.config add column dokument_schluessel text;

create function public.dokumente(code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c privat.config;
begin
  if (select count(*) from privat.fehlversuche where zeit > now() - interval '10 minutes') >= 30 then
    return jsonb_build_object('ok',false,'fehler','Zu viele Fehlversuche. Bitte 10 Minuten warten.'); end if;
  select * into c from privat.config where id=1;
  if not (coalesce(c.pin_hash = extensions.crypt(code, c.pin_hash), false)
       or coalesce(c.mitglieder_hash = extensions.crypt(code, c.mitglieder_hash), false)) then
    insert into privat.fehlversuche default values;
    return jsonb_build_object('ok',false,'fehler','Falsches Passwort'); end if;
  return jsonb_build_object('ok',true,'schluessel',c.dokument_schluessel,
    'liste',(select coalesce(jsonb_agg(jsonb_build_object('datei',d.datei,'titel',d.titel) order by d.reihenfolge),'[]') from privat.dokumente d));
end $$;
revoke all on function public.dokumente(text) from public;
grant execute on function public.dokumente(text) to anon, authenticated;
