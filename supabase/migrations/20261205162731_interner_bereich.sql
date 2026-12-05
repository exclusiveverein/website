alter table privat.config add column mitglieder_hash text;
create table privat.intern (id int primary key default 1 check (id=1), text text not null default '');
alter table privat.intern enable row level security;
insert into privat.intern default values;
create function public.intern(code text, neu text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c privat.config; leitung boolean; mitglied boolean;
begin
  if (select count(*) from privat.fehlversuche where zeit > now() - interval '10 minutes') >= 30 then
    return jsonb_build_object('ok',false,'fehler','Zu viele Fehlversuche. Bitte 10 Minuten warten.'); end if;
  select * into c from privat.config where id=1;
  leitung := coalesce(c.pin_hash = extensions.crypt(code, c.pin_hash), false);
  mitglied := coalesce(c.mitglieder_hash = extensions.crypt(code, c.mitglieder_hash), false);
  if not (leitung or mitglied) then
    insert into privat.fehlversuche default values;
    return jsonb_build_object('ok',false,'fehler','Falsches Passwort'); end if;
  if neu is not null then
    if not leitung then return jsonb_build_object('ok',false,'fehler','Bearbeiten nur mit Leitungs-PIN'); end if;
    update privat.intern set text = left(neu,20000) where id=1;
  end if;
  return jsonb_build_object('ok',true,'leitung',leitung,'text',(select i.text from privat.intern i where id=1));
end $$;
revoke all on function public.intern(text,text) from public;
grant execute on function public.intern(text,text) to anon, authenticated;
