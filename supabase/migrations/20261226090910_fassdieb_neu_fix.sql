-- fd_neu: Konflikt-Spalte über den Primärschlüssel benennen (raum ist auch ein Parameter)
create or replace function public.fd_neu(raum text, plaetze jsonb, stufe text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_pl jsonb := '[]'::jsonb; p jsonb; n int; v_name text; v_ids text[] := '{}'; v_menschen int := 0; v_bot int := 0;
  v_pool text[]; v_verd text[]; v_loesung text[]; v_rest text[]; v_haende jsonb := '[]'::jsonb; je int; i int; v_runde int; v_gt text;
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  if fd_neu.raum !~ '^\d{4}$' then return jsonb_build_object('ok',false,'fehler','Raum ungültig'); end if;
  if fd_neu.stufe not in ('leicht','mittel','schwer') then return jsonb_build_object('ok',false,'fehler','Stärke ungültig'); end if;
  if jsonb_typeof(fd_neu.plaetze) <> 'array' or jsonb_array_length(fd_neu.plaetze) not between 3 and 6 then return jsonb_build_object('ok',false,'fehler','3 bis 6 Plätze nötig'); end if;
  for p in select x from jsonb_array_elements(fd_neu.plaetze) x loop
    if jsonb_typeof(p) <> 'object' or jsonb_typeof(p->'id') <> 'string' then return jsonb_build_object('ok',false,'fehler','Platz ungültig'); end if;
    if p->>'id' = any(v_ids) then return jsonb_build_object('ok',false,'fehler','Platz doppelt'); end if;
    v_ids := v_ids || (p->>'id');
    if coalesce((p->>'bot')::boolean, false) then
      if p->>'id' !~ '^bot-[0-9]$' then return jsonb_build_object('ok',false,'fehler','Bot ungültig'); end if;
      v_bot := v_bot + 1;
      v_pl := v_pl || jsonb_build_array(jsonb_build_object('id', p->>'id', 'name', 'Bot ' || v_bot, 'bot', true));
    else
      -- Namen von Menschen kommen aus der Datenbank, nicht vom Gerät
      select m.name into v_name from privat.mitglieder m where m.user_id::text = p->>'id' and m.status = 'aktiv';
      if v_name is null then return jsonb_build_object('ok',false,'fehler','Unbekanntes Mitglied'); end if;
      v_menschen := v_menschen + 1;
      v_pl := v_pl || jsonb_build_array(jsonb_build_object('id', p->>'id', 'name', v_name, 'bot', false));
    end if;
  end loop;
  if v_menschen = 0 then return jsonb_build_object('ok',false,'fehler','Mindestens ein Mensch'); end if;
  n := jsonb_array_length(v_pl);
  -- Verdächtige: Spitznamen der Konten und der neuesten Anwesenheitsliste, sonst älterer Listen
  select a.gt into v_gt from privat.anwesenheit a order by split_part(a.gt, '-', 1)::int desc, split_part(a.gt, '-', 2)::int desc limit 1;
  select array_agg(x order by random()) into v_pool from (
    select distinct on (lower(trim(nm))) trim(nm) x from (
      select m.name nm from privat.mitglieder m where m.status = 'aktiv'
      union all select a.name from privat.anwesenheit a where a.gt = v_gt) q
    where coalesce(trim(nm), '') <> '' order by lower(trim(nm))) t;
  if coalesce(array_length(v_pool, 1), 0) < 6 then
    select array_agg(x order by random()) into v_pool from (
      select distinct on (lower(trim(nm))) trim(nm) x from (
        select m.name nm from privat.mitglieder m where m.status = 'aktiv'
        union all select a.name from privat.anwesenheit a) q
      where coalesce(trim(nm), '') <> '' order by lower(trim(nm))) t;
  end if;
  if coalesce(array_length(v_pool, 1), 0) < 6 then return jsonb_build_object('ok',false,'fehler','Zu wenige Spitznamen für sechs Verdächtige'); end if;
  v_verd := v_pool[1:6];
  v_loesung := array['v' || floor(random() * 6)::int, 'w' || floor(random() * 6)::int, 'o' || floor(random() * 9)::int];
  select array_agg(k order by random()) into v_rest from (
    select 'v' || g k from generate_series(0, 5) g union all select 'w' || g from generate_series(0, 5) g union all select 'o' || g from generate_series(0, 8) g) t
    where k <> all(v_loesung);
  je := 18 / n;
  for i in 0 .. n - 1 loop v_haende := v_haende || jsonb_build_array(to_jsonb(v_rest[i * je + 1 : (i + 1) * je])); end loop;
  delete from privat.fd_runde r where r.erstellt < now() - interval '2 days';
  insert into privat.fd_runde as r (raum, plaetze, stufe, verdaechtige, loesung, haende, offen)
  values (fd_neu.raum, v_pl, fd_neu.stufe, v_verd, v_loesung, v_haende, coalesce(v_rest[n * je + 1 : 18], '{}'))
  on conflict on constraint fd_runde_pkey do update set runde = r.runde + 1, erstellt = now(), plaetze = excluded.plaetze, stufe = excluded.stufe, verdaechtige = excluded.verdaechtige,
    loesung = excluded.loesung, haende = excluded.haende, offen = excluded.offen, dran = 0, zug = 1, verdacht_gemacht = false, raus = '{}', warte = null,
    verlauf = '[]', ende = false, sieger = null
  returning r.runde into v_runde;
  return jsonb_build_object('ok', true, 'runde', v_runde, 'plaetze', v_pl);
end $$;
