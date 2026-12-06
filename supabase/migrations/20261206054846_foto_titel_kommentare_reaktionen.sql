-- Titel, Kommentare und Reaktionen für Fotos (Galerie und Gruppenbilder), Schlüssel = Storage-Pfad im Bucket galerie
create table privat.foto_titel (pfad text primary key, titel text not null, geaendert timestamptz not null default now());
create table privat.foto_kommentare (
  id bigint generated always as identity primary key,
  pfad text not null, user_id uuid not null references auth.users on delete cascade,
  text text not null check (length(text) between 1 and 1000),
  zeit timestamptz not null default now()
);
create index on privat.foto_kommentare (pfad, zeit);
create table privat.foto_reaktionen (
  pfad text not null, user_id uuid not null references auth.users on delete cascade,
  emoji text not null check (emoji in ('❤️','😂','🔥','🍺','👍')),
  primary key (pfad, user_id, emoji)
);
alter table privat.foto_titel enable row level security;
alter table privat.foto_kommentare enable row level security;
alter table privat.foto_reaktionen enable row level security;

-- Übersicht für die Kacheln
create function public.fotos_uebersicht(pfade text[]) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.ist_mitglied() then return '{}'::jsonb; end if;
  return coalesce((select jsonb_object_agg(p, jsonb_build_object(
      'titel', (select t.titel from privat.foto_titel t where t.pfad = p),
      'reaktionen', (select count(*) from privat.foto_reaktionen r where r.pfad = p),
      'kommentare', (select count(*) from privat.foto_kommentare k where k.pfad = p)))
    from unnest(pfade) p), '{}'::jsonb);
end $$;

-- Details für die Vollbildansicht
create function public.foto_details(pfad text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare ich uuid := auth.uid();
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok', false, 'fehler', 'Nur für Mitglieder'); end if;
  return jsonb_build_object('ok', true,
    'titel', (select t.titel from privat.foto_titel t where t.pfad = foto_details.pfad),
    'reaktionen', (select coalesce(jsonb_agg(jsonb_build_object('emoji', x.emoji, 'anzahl', x.n, 'ich', x.ich, 'namen', x.namen)), '[]') from (
        select r.emoji, count(*) n, bool_or(r.user_id = ich) ich, string_agg(coalesce(nullif(m.name,''),'Mitglied'), ', ' order by m.name) namen
        from privat.foto_reaktionen r left join privat.mitglieder m on m.user_id = r.user_id
        where r.pfad = foto_details.pfad group by r.emoji) x),
    'kommentare', (select coalesce(jsonb_agg(jsonb_build_object('id', k.id, 'text', k.text, 'zeit', k.zeit, 'name', coalesce(nullif(m.name,''),'Mitglied'), 'eigen', k.user_id = ich) order by k.zeit), '[]')
        from privat.foto_kommentare k left join privat.mitglieder m on m.user_id = k.user_id where k.pfad = foto_details.pfad));
end $$;

create function public.foto_aktion(was text, d jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare ich uuid := auth.uid(); admin boolean := public.ist_mitglied(true); p text := d->>'pfad';
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok', false, 'fehler', 'Nur für Mitglieder'); end if;
  case was
  when 'reagieren' then
    if exists (select 1 from privat.foto_reaktionen r where r.pfad = p and r.user_id = ich and r.emoji = d->>'emoji') then
      delete from privat.foto_reaktionen r where r.pfad = p and r.user_id = ich and r.emoji = d->>'emoji';
    else
      insert into privat.foto_reaktionen(pfad, user_id, emoji) values (p, ich, d->>'emoji');
    end if;
  when 'kommentieren' then
    if coalesce(trim(d->>'text'), '') = '' then return jsonb_build_object('ok', false, 'fehler', 'Kommentar ist leer'); end if;
    if (select count(*) from privat.foto_kommentare k where k.user_id = ich and k.zeit > now() - interval '1 minute') >= 10 then
      return jsonb_build_object('ok', false, 'fehler', 'Bitte kurz warten'); end if;
    insert into privat.foto_kommentare(pfad, user_id, text) values (p, ich, left(trim(d->>'text'), 1000));
  when 'kommentar_loeschen' then
    delete from privat.foto_kommentare k where k.id = (d->>'id')::bigint and (k.user_id = ich or admin);
  when 'titel' then
    if not admin then return jsonb_build_object('ok', false, 'fehler', 'Titel setzen nur für Admins'); end if;
    if coalesce(trim(d->>'titel'), '') = '' then delete from privat.foto_titel t where t.pfad = p;
    else insert into privat.foto_titel(pfad, titel) values (p, left(trim(d->>'titel'), 120))
      on conflict (pfad) do update set titel = excluded.titel, geaendert = now(); end if;
  when 'umziehen' then
    -- Pfade nach Verschieben/Ersetzen nachziehen: exakter Pfad oder Ordner-Präfix
    if not admin then return jsonb_build_object('ok', false, 'fehler', 'Nur für Admins'); end if;
    update privat.foto_titel t set pfad = (d->>'neu') || substr(t.pfad, length(d->>'alt') + 1) where t.pfad = d->>'alt' or t.pfad like (d->>'alt') || '/%';
    update privat.foto_kommentare k set pfad = (d->>'neu') || substr(k.pfad, length(d->>'alt') + 1) where k.pfad = d->>'alt' or k.pfad like (d->>'alt') || '/%';
    update privat.foto_reaktionen r set pfad = (d->>'neu') || substr(r.pfad, length(d->>'alt') + 1) where r.pfad = d->>'alt' or r.pfad like (d->>'alt') || '/%';
  when 'aufraeumen' then
    if not admin then return jsonb_build_object('ok', false, 'fehler', 'Nur für Admins'); end if;
    delete from privat.foto_titel t where t.pfad = p or t.pfad like p || '/%';
    delete from privat.foto_kommentare k where k.pfad = p or k.pfad like p || '/%';
    delete from privat.foto_reaktionen r where r.pfad = p or r.pfad like p || '/%';
  else return jsonb_build_object('ok', false, 'fehler', 'Unbekannte Aktion');
  end case;
  return jsonb_build_object('ok', true);
exception when others then return jsonb_build_object('ok', false, 'fehler', sqlerrm);
end $$;

revoke all on function public.fotos_uebersicht(text[]), public.foto_details(text), public.foto_aktion(text, jsonb) from public, anon;
grant execute on function public.fotos_uebersicht(text[]), public.foto_details(text), public.foto_aktion(text, jsonb) to authenticated;
