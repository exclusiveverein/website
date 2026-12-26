-- Fassdieb: Wer hat das goldene Fass weggeschafft, womit und von wo?
-- Alles Geheime liegt nur hier: Lösung, Karten der Plätze, welche Karte wem gezeigt wurde. Runden nach 2 Tagen weg, kein Log.
-- Karten: v0–v5 (Verdächtige: Spitznamen aus Konten und Anwesenheit), w0–w5 (womit), o0–o8 (Orte); Namen von w und o stehen im Code.
create table privat.fd_runde (
  raum text primary key,
  runde int not null default 1,
  erstellt timestamptz not null default now(),
  plaetze jsonb not null,
  stufe text not null default 'mittel',
  verdaechtige text[] not null,
  loesung text[] not null,
  haende jsonb not null,
  offen text[] not null default '{}',
  dran int not null default 0,
  zug int not null default 1,
  verdacht_gemacht boolean not null default false,
  raus int[] not null default '{}',
  warte jsonb,
  verlauf jsonb not null default '[]',
  ende boolean not null default false,
  sieger int
);
alter table privat.fd_runde enable row level security;

create or replace function privat.fd_karten_ok(k text[]) returns boolean language sql immutable set search_path to '' as $$
  select k is not null and array_length(k, 1) = 3 and k[1] ~ '^v[0-5]$' and k[2] ~ '^w[0-5]$' and k[3] ~ '^o[0-8]$'
$$;
create or replace function privat.fd_jetzt_ms() returns bigint language sql stable set search_path to '' as $$ select (extract(epoch from now()) * 1000)::bigint $$;

/** Platz des angemeldeten Mitglieds in der Runde, sonst null. */
create or replace function privat.fd_mein_platz(r privat.fd_runde) returns int language sql stable set search_path to '' as $$
  select (x.n - 1)::int from jsonb_array_elements(r.plaetze) with ordinality x(p, n) where not coalesce((x.p->>'bot')::boolean, false) and x.p->>'id' = auth.uid()::text limit 1
$$;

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
  on conflict (raum) do update set runde = r.runde + 1, erstellt = now(), plaetze = excluded.plaetze, stufe = excluded.stufe, verdaechtige = excluded.verdaechtige,
    loesung = excluded.loesung, haende = excluded.haende, offen = excluded.offen, dran = 0, zug = 1, verdacht_gemacht = false, raus = '{}', warte = null,
    verlauf = '[]', ende = false, sieger = null
  returning r.runde into v_runde;
  return jsonb_build_object('ok', true, 'runde', v_runde, 'plaetze', v_pl);
end $$;

/** Was alle sehen dürfen. Die Lösung erst am Ende, gezeigte Karten nie. */
create or replace function privat.fd_oeffentlich(r privat.fd_runde) returns jsonb language sql stable set search_path to '' as $$
  select jsonb_build_object('ok', true, 'runde', r.runde, 'dran', r.dran, 'zug', r.zug, 'raus', to_jsonb(r.raus), 'ende', r.ende, 'sieger', r.sieger,
    'verdaechtige', to_jsonb(r.verdaechtige), 'offen', to_jsonb(r.offen), 'plaetze', r.plaetze,
    'anzahl', (select jsonb_agg(jsonb_array_length(h) order by n) from jsonb_array_elements(r.haende) with ordinality x(h, n)),
    'warte', case when r.warte is null then null else jsonb_build_object('von', r.warte->'von', 'zeiger', r.warte->'zeiger', 'seit', r.warte->'seit') end,
    'verlauf', coalesce((select jsonb_agg(e - 'gezeigt' order by n) from jsonb_array_elements(r.verlauf) with ordinality x(e, n)), '[]'::jsonb),
    'loesung', case when r.ende then to_jsonb(r.loesung) else null end)
$$;

create or replace function public.fd_status(raum text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare r privat.fd_runde;
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  select * into r from privat.fd_runde x where x.raum = fd_status.raum;
  if not found then return jsonb_build_object('ok',false,'fehler','Keine Runde'); end if;
  return privat.fd_oeffentlich(r);
end $$;

/** Eigene Karten, was man mir gezeigt hat, was ich gezeigt habe, und ob ich gerade eine Karte zeigen muss. */
create or replace function public.fd_meine(raum text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare r privat.fd_runde; ich int;
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  select * into r from privat.fd_runde x where x.raum = fd_meine.raum;
  if not found then return jsonb_build_object('ok',false,'fehler','Keine Runde'); end if;
  ich := privat.fd_mein_platz(r);
  if ich is null then return jsonb_build_object('ok',false,'fehler','Du spielst in dieser Runde nicht mit'); end if;
  return jsonb_build_object('ok', true, 'runde', r.runde, 'platz', ich, 'hand', r.haende->ich,
    'gesehen', coalesce((select jsonb_agg(jsonb_build_object('zug', e->'zug', 'von', e->'zeiger', 'karte', e->'gezeigt') order by n) from jsonb_array_elements(r.verlauf) with ordinality x(e, n)
      where e->>'typ' = 'verdacht' and (e->>'von')::int = ich and e->>'gezeigt' is not null), '[]'::jsonb),
    'gezeigt', coalesce((select jsonb_agg(jsonb_build_object('zug', e->'zug', 'an', e->'von', 'karte', e->'gezeigt') order by n) from jsonb_array_elements(r.verlauf) with ordinality x(e, n)
      where e->>'typ' = 'verdacht' and (e->>'zeiger')::int = ich and e->>'gezeigt' is not null), '[]'::jsonb),
    'warte', case when r.warte is not null and (r.warte->>'zeiger')::int = ich then jsonb_build_object('von', r.warte->'von', 'karten', r.warte->'karten') else null end);
end $$;

/** Verdächtigen für einen Platz: wer reihum als Erster eine der Karten hat, zeigt eine. Bots und wer nur eine passende hat, zeigen sofort. */
create or replace function privat.fd_verdacht(p_raum text, p_zug int, p_platz int, p_karten text[]) returns jsonb language plpgsql set search_path to '' as $$
declare r privat.fd_runde; n int; h int; v_passend text[]; v_schon text[]; v_karte text; v_eintrag jsonb; v_warte jsonb;
begin
  select * into r from privat.fd_runde x where x.raum = p_raum for update;
  if not found then return jsonb_build_object('ok',false,'fehler','Keine Runde'); end if;
  if r.ende or p_zug is distinct from r.zug or p_platz is distinct from r.dran then return jsonb_build_object('ok',false,'fehler','Gerade nicht dran'); end if;
  if r.verdacht_gemacht then return jsonb_build_object('ok',false,'fehler','In diesem Zug schon verdächtigt'); end if;
  if r.warte is not null then return jsonb_build_object('ok',false,'fehler','Es wird noch eine Karte gezeigt'); end if;
  if not privat.fd_karten_ok(p_karten) then return jsonb_build_object('ok',false,'fehler','Karten ungültig'); end if;
  n := jsonb_array_length(r.plaetze);
  v_eintrag := jsonb_build_object('zug', r.zug, 'von', p_platz, 'typ', 'verdacht', 'karten', to_jsonb(p_karten), 'zeiger', null);
  h := (p_platz + 1) % n;
  while h <> p_platz loop
    select array_agg(k) into v_passend from jsonb_array_elements_text(r.haende->h) k where k = any(p_karten);
    if v_passend is not null then
      v_eintrag := v_eintrag || jsonb_build_object('zeiger', h);
      if coalesce((r.plaetze->h->>'bot')::boolean, false) then
        -- Bot: lieber eine Karte, die der Fragende schon von ihm kennt
        select array_agg(e->>'gezeigt') into v_schon from jsonb_array_elements(r.verlauf) e
          where e->>'typ' = 'verdacht' and (e->>'von')::int = p_platz and (e->>'zeiger')::int = h and e->>'gezeigt' is not null;
        select k into v_karte from unnest(v_passend) k order by (k = any(coalesce(v_schon, '{}'))) desc, random() limit 1;
        v_eintrag := v_eintrag || jsonb_build_object('gezeigt', v_karte);
      elsif array_length(v_passend, 1) = 1 then
        v_eintrag := v_eintrag || jsonb_build_object('gezeigt', v_passend[1]);
      else
        v_warte := jsonb_build_object('von', p_platz, 'zeiger', h, 'karten', to_jsonb(v_passend), 'seit', privat.fd_jetzt_ms());
      end if;
      exit;
    end if;
    h := (h + 1) % n;
  end loop;
  update privat.fd_runde x set verdacht_gemacht = true, warte = v_warte, verlauf = x.verlauf || jsonb_build_array(v_eintrag) where x.raum = p_raum;
  return jsonb_build_object('ok', true, 'zeiger', v_eintrag->'zeiger', 'wartet', v_warte is not null);
end $$;

create or replace function privat.fd_anklage(p_raum text, p_zug int, p_platz int, p_karten text[]) returns jsonb language plpgsql set search_path to '' as $$
declare r privat.fd_runde; v_richtig boolean; v_raus int[]; v_ende boolean;
begin
  select * into r from privat.fd_runde x where x.raum = p_raum for update;
  if not found then return jsonb_build_object('ok',false,'fehler','Keine Runde'); end if;
  if r.ende or p_zug is distinct from r.zug or p_platz is distinct from r.dran then return jsonb_build_object('ok',false,'fehler','Gerade nicht dran'); end if;
  if r.warte is not null then return jsonb_build_object('ok',false,'fehler','Es wird noch eine Karte gezeigt'); end if;
  if not privat.fd_karten_ok(p_karten) then return jsonb_build_object('ok',false,'fehler','Karten ungültig'); end if;
  v_richtig := p_karten = r.loesung;
  v_raus := case when v_richtig then r.raus else r.raus || p_platz end;
  v_ende := v_richtig or array_length(v_raus, 1) >= jsonb_array_length(r.plaetze);
  update privat.fd_runde x set raus = v_raus, ende = v_ende, sieger = case when v_richtig then p_platz else null end,
    verlauf = x.verlauf || jsonb_build_array(jsonb_build_object('zug', r.zug, 'von', p_platz, 'typ', 'anklage', 'karten', to_jsonb(p_karten), 'richtig', v_richtig))
  where x.raum = p_raum;
  return jsonb_build_object('ok', true, 'richtig', v_richtig, 'ende', v_ende);
end $$;

create or replace function public.fd_verdacht(raum text, zug int, karten text[]) returns jsonb language plpgsql security definer set search_path to '' as $$
declare r privat.fd_runde;
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  select * into r from privat.fd_runde x where x.raum = fd_verdacht.raum;
  if not found then return jsonb_build_object('ok',false,'fehler','Keine Runde'); end if;
  return privat.fd_verdacht(fd_verdacht.raum, fd_verdacht.zug, privat.fd_mein_platz(r), fd_verdacht.karten);
end $$;

create or replace function public.fd_anklage(raum text, zug int, karten text[]) returns jsonb language plpgsql security definer set search_path to '' as $$
declare r privat.fd_runde;
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  select * into r from privat.fd_runde x where x.raum = fd_anklage.raum;
  if not found then return jsonb_build_object('ok',false,'fehler','Keine Runde'); end if;
  return privat.fd_anklage(fd_anklage.raum, fd_anklage.zug, privat.fd_mein_platz(r), fd_anklage.karten);
end $$;

/** Wer zeigen muss, wählt die Karte selbst. */
create or replace function public.fd_zeigen(raum text, karte text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare r privat.fd_runde; n int;
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  select * into r from privat.fd_runde x where x.raum = fd_zeigen.raum for update;
  if not found or r.warte is null then return jsonb_build_object('ok',false,'fehler','Gerade muss niemand zeigen'); end if;
  if privat.fd_mein_platz(r) is distinct from (r.warte->>'zeiger')::int then return jsonb_build_object('ok',false,'fehler','Du musst gerade nichts zeigen'); end if;
  if not (r.warte->'karten') ? fd_zeigen.karte then return jsonb_build_object('ok',false,'fehler','Diese Karte passt nicht'); end if;
  n := jsonb_array_length(r.verlauf) - 1;
  update privat.fd_runde x set warte = null, verlauf = jsonb_set(x.verlauf, array[n::text, 'gezeigt'], to_jsonb(fd_zeigen.karte)) where x.raum = fd_zeigen.raum;
  return jsonb_build_object('ok', true);
end $$;

/** Wer nach 45 Sekunden noch nicht gezeigt hat (Handy weg), für den zeigt die Datenbank eine passende Karte. */
create or replace function public.fd_zeigen_zufall(raum text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare r privat.fd_runde; n int; v_karte text;
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  select * into r from privat.fd_runde x where x.raum = fd_zeigen_zufall.raum for update;
  if not found or r.warte is null then return jsonb_build_object('ok',false,'fehler','Gerade muss niemand zeigen'); end if;
  if (r.warte->>'seit')::bigint > privat.fd_jetzt_ms() - 45000 then return jsonb_build_object('ok',false,'fehler','Noch nicht'); end if;
  select k into v_karte from jsonb_array_elements_text(r.warte->'karten') k order by random() limit 1;
  n := jsonb_array_length(r.verlauf) - 1;
  update privat.fd_runde x set warte = null, verlauf = jsonb_set(x.verlauf, array[n::text, 'gezeigt'], to_jsonb(v_karte)) where x.raum = fd_zeigen_zufall.raum;
  return jsonb_build_object('ok', true);
end $$;

/** Nächster Zug: zum nächsten Platz, der noch im Rennen ist. */
create or replace function public.fd_weiter(raum text, zug int) returns jsonb language plpgsql security definer set search_path to '' as $$
declare r privat.fd_runde; n int; d int; i int;
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  select * into r from privat.fd_runde x where x.raum = fd_weiter.raum for update;
  if not found then return jsonb_build_object('ok',false,'fehler','Keine Runde'); end if;
  if r.ende or fd_weiter.zug is distinct from r.zug then return jsonb_build_object('ok',false,'fehler','Zug ist schon vorbei'); end if;
  if r.warte is not null then return jsonb_build_object('ok',false,'fehler','Es wird noch eine Karte gezeigt'); end if;
  n := jsonb_array_length(r.plaetze); d := r.dran;
  for i in 1 .. n loop d := (d + 1) % n; exit when not d = any(r.raus); end loop;
  update privat.fd_runde x set dran = d, zug = r.zug + 1, verdacht_gemacht = false where x.raum = fd_weiter.raum;
  return jsonb_build_object('ok', true, 'dran', d, 'zug', r.zug + 1);
end $$;

/** Nur für die Bot-Funktion (service_role): was der Bot am Zug wissen darf. */
create or replace function public.fd_bot_sicht(raum text, zug int) returns jsonb language plpgsql security definer set search_path to '' as $$
declare r privat.fd_runde;
begin
  select * into r from privat.fd_runde x where x.raum = fd_bot_sicht.raum;
  if not found or r.ende or fd_bot_sicht.zug is distinct from r.zug then return jsonb_build_object('ok',false,'fehler','Gerade kein Bot am Zug'); end if;
  if not coalesce((r.plaetze->r.dran->>'bot')::boolean, false) then return jsonb_build_object('ok',false,'fehler','Gerade kein Bot am Zug'); end if;
  return jsonb_build_object('ok', true, 'platz', r.dran, 'stufe', r.stufe, 'hand', r.haende->r.dran, 'offen', to_jsonb(r.offen), 'raus', to_jsonb(r.raus),
    'verdacht_gemacht', r.verdacht_gemacht,
    'anzahl', (select jsonb_agg(jsonb_array_length(h) order by n) from jsonb_array_elements(r.haende) with ordinality x(h, n)),
    'verlauf', coalesce((select jsonb_agg(case when (e->>'von')::int = r.dran then e else e - 'gezeigt' end order by n) from jsonb_array_elements(r.verlauf) with ordinality x(e, n)), '[]'::jsonb));
end $$;

create or replace function public.fd_bot_verdacht(raum text, zug int, karten text[]) returns jsonb language plpgsql security definer set search_path to '' as $$
declare r privat.fd_runde;
begin
  select * into r from privat.fd_runde x where x.raum = fd_bot_verdacht.raum;
  if not found or not coalesce((r.plaetze->r.dran->>'bot')::boolean, false) then return jsonb_build_object('ok',false,'fehler','Gerade kein Bot am Zug'); end if;
  return privat.fd_verdacht(fd_bot_verdacht.raum, fd_bot_verdacht.zug, r.dran, fd_bot_verdacht.karten);
end $$;

create or replace function public.fd_bot_anklage(raum text, zug int, karten text[]) returns jsonb language plpgsql security definer set search_path to '' as $$
declare r privat.fd_runde;
begin
  select * into r from privat.fd_runde x where x.raum = fd_bot_anklage.raum;
  if not found or not coalesce((r.plaetze->r.dran->>'bot')::boolean, false) then return jsonb_build_object('ok',false,'fehler','Gerade kein Bot am Zug'); end if;
  return privat.fd_anklage(fd_bot_anklage.raum, fd_bot_anklage.zug, r.dran, fd_bot_anklage.karten);
end $$;

revoke all on function privat.fd_karten_ok(text[]), privat.fd_jetzt_ms(), privat.fd_mein_platz(privat.fd_runde), privat.fd_oeffentlich(privat.fd_runde),
  privat.fd_verdacht(text, int, int, text[]), privat.fd_anklage(text, int, int, text[]) from public, anon, authenticated;
revoke all on function public.fd_neu(text, jsonb, text), public.fd_status(text), public.fd_meine(text), public.fd_verdacht(text, int, text[]), public.fd_anklage(text, int, text[]),
  public.fd_zeigen(text, text), public.fd_zeigen_zufall(text), public.fd_weiter(text, int),
  public.fd_bot_sicht(text, int), public.fd_bot_verdacht(text, int, text[]), public.fd_bot_anklage(text, int, text[]) from public, anon;
grant execute on function public.fd_neu(text, jsonb, text), public.fd_status(text), public.fd_meine(text), public.fd_verdacht(text, int, text[]), public.fd_anklage(text, int, text[]),
  public.fd_zeigen(text, text), public.fd_zeigen_zufall(text), public.fd_weiter(text, int) to authenticated;
revoke all on function public.fd_bot_sicht(text, int), public.fd_bot_verdacht(text, int, text[]), public.fd_bot_anklage(text, int, text[]) from authenticated;
grant execute on function public.fd_bot_sicht(text, int), public.fd_bot_verdacht(text, int, text[]), public.fd_bot_anklage(text, int, text[]) to service_role;
