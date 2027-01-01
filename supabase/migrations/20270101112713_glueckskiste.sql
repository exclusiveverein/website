-- Glückskiste (nur zum Spaß): Kronkorken sammeln (Tagesbonus, Spielhalle-Runden) und Kisten öffnen.
-- Gewinne, Stufen und Gewichte stehen nur in privat.inhalte → glueckskiste, nicht hier.
create table privat.glueck_konto (
  user_id uuid primary key references auth.users(id) on delete cascade,
  kronkorken int not null default 0 check (kronkorken >= 0),
  geaendert timestamptz not null default now()
);
create table privat.glueck_bonus_tag (
  user_id uuid not null references auth.users(id) on delete cascade,
  tag date not null,
  art text not null check (art in ('login', 'spielhalle')),
  anzahl int not null default 0,
  primary key (user_id, tag, art)
);
create table privat.glueck_zug (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  gewinn text not null,
  stufe text not null,
  zeit timestamptz not null default now()
);
create index glueck_zug_user_idx on privat.glueck_zug (user_id, zeit desc);
create index glueck_zug_stufe_idx on privat.glueck_zug (stufe, zeit desc);
alter table privat.glueck_konto enable row level security;
alter table privat.glueck_bonus_tag enable row level security;
alter table privat.glueck_zug enable row level security;

-- Einstellungen aus privat.inhalte: {preis, bonus, spielhalle, spielhalle_max, gewinne:[{id,name,stufe,gewicht,zeichen,kronkorken?}]}
create or replace function privat.glueck_katalog() returns jsonb language sql stable set search_path to '' as $$
  select coalesce((select daten from privat.inhalte where schluessel = 'glueckskiste'), '{}'::jsonb)
$$;

-- Bonus gutschreiben, höchstens so oft wie erlaubt je Tag (deutsche Zeit). Gibt die gutgeschriebene Menge zurück.
create or replace function privat.glueck_gutschrift(uid uuid, p_art text) returns int language plpgsql set search_path to '' as $$
declare k jsonb := privat.glueck_katalog(); menge int; maxi int; heute date := (now() at time zone 'Europe/Berlin')::date; n int;
begin
  if p_art = 'login' then menge := coalesce((k->>'bonus')::int, 100); maxi := 1;
  elsif p_art = 'spielhalle' then menge := coalesce((k->>'spielhalle')::int, 5); maxi := coalesce((k->>'spielhalle_max')::int, 10);
  else return 0; end if;
  insert into privat.glueck_konto (user_id) values (uid) on conflict (user_id) do nothing;
  insert into privat.glueck_bonus_tag as b (user_id, tag, art, anzahl) values (uid, heute, p_art, 1)
    on conflict (user_id, tag, art) do update set anzahl = b.anzahl + 1 where b.anzahl < maxi
    returning anzahl into n;
  if n is null then return 0; end if;
  update privat.glueck_konto set kronkorken = kronkorken + menge, geaendert = now() where user_id = uid;
  return menge;
end $$;

create or replace function public.glueck_bonus(art text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare uid uuid := auth.uid(); g int;
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok', false, 'fehler', 'Nur für Mitglieder'); end if;
  g := privat.glueck_gutschrift(uid, art);
  return jsonb_build_object('ok', true, 'gutschrift', g, 'kronkorken', (select kronkorken from privat.glueck_konto where user_id = uid));
end $$;

create or replace function public.glueck_stand() returns jsonb language plpgsql security definer set search_path to '' as $$
declare uid uuid := auth.uid(); k jsonb := privat.glueck_katalog(); summe numeric; bonus int;
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok', false, 'fehler', 'Nur für Mitglieder'); end if;
  bonus := privat.glueck_gutschrift(uid, 'login');
  select sum((g->>'gewicht')::numeric) into summe from jsonb_array_elements(coalesce(k->'gewinne', '[]')) g;
  return jsonb_build_object('ok', true, 'bonus', bonus,
    'kronkorken', (select kronkorken from privat.glueck_konto where user_id = uid),
    'preis', coalesce((k->>'preis')::int, 10),
    'spielhalle', jsonb_build_object('menge', coalesce((k->>'spielhalle')::int, 5), 'max', coalesce((k->>'spielhalle_max')::int, 10),
       'heute', coalesce((select anzahl from privat.glueck_bonus_tag where user_id = uid and tag = (now() at time zone 'Europe/Berlin')::date and art = 'spielhalle'), 0)),
    'gewinne', coalesce((select jsonb_agg(jsonb_build_object('id', g->>'id', 'name', g->>'name', 'stufe', g->>'stufe', 'zeichen', g->>'zeichen',
        'chance', round((g->>'gewicht')::numeric * 100 / nullif(summe, 0), 2)) order by (g->>'gewicht')::numeric) from jsonb_array_elements(coalesce(k->'gewinne', '[]')) g), '[]'),
    'inventar', coalesce((select jsonb_object_agg(gewinn, n) from (select gewinn, count(*) n from privat.glueck_zug where user_id = uid group by gewinn) x), '{}'),
    'geoeffnet', (select count(*) from privat.glueck_zug where user_id = uid),
    'ruhm', coalesce((select jsonb_agg(jsonb_build_object('name', coalesce(m.name, '?'), 'gewinn', z.gewinn, 'stufe', z.stufe, 'zeit', z.zeit) order by z.zeit desc)
        from (select * from privat.glueck_zug where stufe in ('legendaer', 'episch') order by zeit desc limit 20) z left join privat.mitglieder m on m.user_id = z.user_id), '[]'));
end $$;

-- Kisten öffnen (1 bis 10): Kronkorken abziehen, gewichtet ziehen, Kronkorken-Gewinne gleich gutschreiben.
create or replace function public.glueck_oeffnen(anzahl int default 1) returns jsonb language plpgsql security definer set search_path to '' as $$
declare uid uuid := auth.uid(); k jsonb := privat.glueck_katalog(); preis int := coalesce((k->>'preis')::int, 10);
  konto int; summe numeric; r numeric; g jsonb; ergebnis jsonb := '[]'; i int;
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok', false, 'fehler', 'Nur für Mitglieder'); end if;
  if anzahl is null or anzahl < 1 or anzahl > 10 then return jsonb_build_object('ok', false, 'fehler', 'Zwischen 1 und 10 Kisten'); end if;
  select sum((x->>'gewicht')::numeric) into summe from jsonb_array_elements(coalesce(k->'gewinne', '[]')) x;
  if coalesce(summe, 0) <= 0 then return jsonb_build_object('ok', false, 'fehler', 'Die Kiste ist noch leer'); end if;
  insert into privat.glueck_konto (user_id) values (uid) on conflict (user_id) do nothing;
  select kronkorken into konto from privat.glueck_konto where user_id = uid for update;
  if konto < preis * anzahl then return jsonb_build_object('ok', false, 'fehler', 'Nicht genug Kronkorken', 'kronkorken', konto); end if;
  update privat.glueck_konto set kronkorken = kronkorken - preis * anzahl, geaendert = now() where user_id = uid;
  for i in 1..anzahl loop
    r := random() * summe;
    select x into g from (select x, sum((x->>'gewicht')::numeric) over (order by o) bis from jsonb_array_elements(k->'gewinne') with ordinality t(x, o)) s
      where bis > r order by bis limit 1;
    if g is null then select x into g from jsonb_array_elements(k->'gewinne') x limit 1; end if;
    insert into privat.glueck_zug (user_id, gewinn, stufe) values (uid, g->>'name', g->>'stufe');
    if coalesce((g->>'kronkorken')::int, 0) > 0 then
      update privat.glueck_konto set kronkorken = kronkorken + (g->>'kronkorken')::int where user_id = uid;
    end if;
    ergebnis := ergebnis || jsonb_build_array(jsonb_build_object('id', g->>'id', 'name', g->>'name', 'stufe', g->>'stufe', 'zeichen', g->>'zeichen', 'kronkorken', coalesce((g->>'kronkorken')::int, 0)));
  end loop;
  return jsonb_build_object('ok', true, 'gewinne', ergebnis, 'kronkorken', (select kronkorken from privat.glueck_konto where user_id = uid));
end $$;

revoke all on function privat.glueck_katalog() from public, anon, authenticated;
revoke all on function privat.glueck_gutschrift(uuid, text) from public, anon, authenticated;
revoke all on function public.glueck_bonus(text) from public, anon;
revoke all on function public.glueck_stand() from public, anon;
revoke all on function public.glueck_oeffnen(int) from public, anon;
grant execute on function public.glueck_bonus(text) to authenticated;
grant execute on function public.glueck_stand() to authenticated;
grant execute on function public.glueck_oeffnen(int) to authenticated;
