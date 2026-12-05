-- PDFs fuer den Mitgliederbereich; Inhalte werden separat eingespielt, nicht im Repo
create table privat.dokumente (
  schluessel text primary key,
  titel text not null,
  dateiname text not null,
  inhalt bytea not null,
  reihenfolge int not null default 0
);
alter table privat.dokumente enable row level security;

create function public.dokument(code text, schluessel text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c privat.config; ok boolean; d privat.dokumente;
begin
  if (select count(*) from privat.fehlversuche where zeit > now() - interval '10 minutes') >= 30 then
    return jsonb_build_object('ok',false,'fehler','Zu viele Fehlversuche. Bitte 10 Minuten warten.'); end if;
  select * into c from privat.config where id=1;
  ok := coalesce(c.pin_hash = extensions.crypt(code, c.pin_hash), false)
     or coalesce(c.mitglieder_hash = extensions.crypt(code, c.mitglieder_hash), false);
  if not ok then
    insert into privat.fehlversuche default values;
    return jsonb_build_object('ok',false,'fehler','Falsches Passwort'); end if;
  if schluessel is null then
    return jsonb_build_object('ok',true,'liste',(select coalesce(jsonb_agg(jsonb_build_object('schluessel',x.schluessel,'titel',x.titel,'dateiname',x.dateiname) order by x.reihenfolge),'[]') from privat.dokumente x));
  end if;
  select * into d from privat.dokumente x where x.schluessel = dokument.schluessel;
  if d.schluessel is null then return jsonb_build_object('ok',false,'fehler','Dokument nicht gefunden'); end if;
  return jsonb_build_object('ok',true,'dateiname',d.dateiname,'inhalt',encode(d.inhalt,'base64'));
end $$;
revoke all on function public.dokument(text,text) from public;
grant execute on function public.dokument(text,text) to anon, authenticated;
