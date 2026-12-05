-- Persoenliche Konten ueber Supabase Auth. Neue Konten warten auf Freischaltung durch einen Admin.
create table privat.mitglieder (
  user_id uuid primary key references auth.users on delete cascade,
  name text not null default '',
  status text not null default 'wartend' check (status in ('wartend','aktiv','gesperrt')),
  rolle text not null default 'mitglied' check (rolle in ('mitglied','admin')),
  created_at timestamptz not null default now()
);
alter table privat.mitglieder enable row level security;

create function privat.neues_konto() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into privat.mitglieder(user_id, name) values (new.id, left(trim(coalesce(new.raw_user_meta_data->>'name','')),60))
  on conflict do nothing;
  return new;
end $$;
create trigger mitglied_anlegen after insert on auth.users for each row execute function privat.neues_konto();

create function privat.ich() returns privat.mitglieder language sql stable security definer set search_path = '' as $$
  select * from privat.mitglieder where user_id = auth.uid()
$$;

-- Eigener Status
create function public.mein_konto() returns jsonb language plpgsql security definer set search_path = '' as $$
declare m privat.mitglieder := privat.ich();
begin
  if m.user_id is null then return jsonb_build_object('ok',false,'fehler','Nicht angemeldet'); end if;
  return jsonb_build_object('ok',true,'name',m.name,'status',m.status,'rolle',m.rolle);
end $$;

-- Inhalte fuer freigeschaltete Mitglieder
create function public.mitglieder_inhalt() returns jsonb language plpgsql security definer set search_path = '' as $$
declare m privat.mitglieder := privat.ich();
begin
  if m.status is distinct from 'aktiv' then return jsonb_build_object('ok',false,'fehler','Noch nicht freigeschaltet'); end if;
  return jsonb_build_object('ok',true,
    'text',(select i.text from privat.intern i where i.id=1),
    'schluessel',(select c.dokument_schluessel from privat.config c where c.id=1),
    'liste',(select coalesce(jsonb_agg(jsonb_build_object('datei',d.datei,'titel',d.titel) order by d.reihenfolge),'[]') from privat.dokumente d));
end $$;

create function public.mitglieder_text_speichern(neu text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare m privat.mitglieder := privat.ich();
begin
  if m.status is distinct from 'aktiv' or m.rolle <> 'admin' then return jsonb_build_object('ok',false,'fehler','Nur für Admins'); end if;
  update privat.intern set text = left(coalesce(neu,''),20000) where id=1;
  return jsonb_build_object('ok',true);
end $$;

-- Verwaltung
create function public.mitglieder_liste() returns jsonb language plpgsql security definer set search_path = '' as $$
declare m privat.mitglieder := privat.ich();
begin
  if m.status is distinct from 'aktiv' or m.rolle <> 'admin' then return jsonb_build_object('ok',false,'fehler','Nur für Admins'); end if;
  return jsonb_build_object('ok',true,'liste',(select coalesce(jsonb_agg(jsonb_build_object(
      'id',x.user_id,'name',x.name,'email',u.email,'status',x.status,'rolle',x.rolle,'seit',x.created_at)
      order by (x.status='wartend') desc, x.name),'[]')
    from privat.mitglieder x join auth.users u on u.id=x.user_id));
end $$;

create function public.mitglied_setzen(ziel uuid, status text default null, rolle text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m privat.mitglieder := privat.ich();
begin
  if m.status is distinct from 'aktiv' or m.rolle <> 'admin' then return jsonb_build_object('ok',false,'fehler','Nur für Admins'); end if;
  if ziel = m.user_id then return jsonb_build_object('ok',false,'fehler','Das eigene Konto kann nicht geändert werden'); end if;
  if status is not null and status not in ('wartend','aktiv','gesperrt') then return jsonb_build_object('ok',false,'fehler','Ungültiger Status'); end if;
  if rolle is not null and rolle not in ('mitglied','admin') then return jsonb_build_object('ok',false,'fehler','Ungültige Rolle'); end if;
  update privat.mitglieder x set status = coalesce(mitglied_setzen.status, x.status), rolle = coalesce(mitglied_setzen.rolle, x.rolle) where x.user_id = ziel;
  if not found then return jsonb_build_object('ok',false,'fehler','Konto nicht gefunden'); end if;
  return jsonb_build_object('ok',true);
end $$;

-- Erster Admin: eigenes Konto mit der Leitungs-PIN freischalten
create function public.admin_mit_pin(pin text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare m privat.mitglieder := privat.ich();
begin
  if m.user_id is null then return jsonb_build_object('ok',false,'fehler','Nicht angemeldet'); end if;
  if (select count(*) from privat.fehlversuche where zeit > now() - interval '10 minutes') >= 30 then
    return jsonb_build_object('ok',false,'fehler','Zu viele Fehlversuche. Bitte 10 Minuten warten.'); end if;
  if not exists (select 1 from privat.config c where c.pin_hash = extensions.crypt(pin, c.pin_hash)) then
    insert into privat.fehlversuche default values;
    return jsonb_build_object('ok',false,'fehler','Falsche PIN'); end if;
  update privat.mitglieder set status='aktiv', rolle='admin' where user_id=m.user_id;
  return jsonb_build_object('ok',true);
end $$;

-- Altes gemeinsames Passwort abschaffen
drop function public.intern(text,text);
drop function public.dokumente(text);
update privat.config set mitglieder_hash = null;

revoke all on function privat.ich(), public.mein_konto(), public.mitglieder_inhalt(), public.mitglieder_text_speichern(text),
  public.mitglieder_liste(), public.mitglied_setzen(uuid,text,text), public.admin_mit_pin(text) from public, anon;
grant execute on function public.mein_konto(), public.mitglieder_inhalt(), public.mitglieder_text_speichern(text),
  public.mitglieder_liste(), public.mitglied_setzen(uuid,text,text), public.admin_mit_pin(text) to authenticated;
revoke all on privat.mitglieder from anon, authenticated;
-- Nachtrag (direkt ausgefuehrt): kein Zugriff auf Schema privat fuer authenticated
revoke usage on schema privat from authenticated;
revoke execute on function privat.ich() from authenticated;
