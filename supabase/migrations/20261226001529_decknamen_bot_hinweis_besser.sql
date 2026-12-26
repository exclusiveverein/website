-- Bot-Hinweise besser (Agenten-Test): meidet Oberbegriffe mit Passanten, nimmt möglichst viele eigene Wörter
-- und wiederholt keinen Hinweis, solange es andere gibt (benutzte Begriffe in bot_cache.benutzt).
create or replace function public.dn_bot_hinweis(raum text, team text, stufe text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare r privat.dn_runde; gegner text; zustand text; b text; n int; hinweis jsonb; benutzt jsonb;
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  if dn_bot_hinweis.team not in ('rot','blau') then return jsonb_build_object('ok',false,'fehler','Team ungültig'); end if;
  select * into r from privat.dn_runde x where x.raum = dn_bot_hinweis.raum for update;
  if not found then return jsonb_build_object('ok',false,'fehler','Keine Runde'); end if;
  if r.woerter is null then return jsonb_build_object('ok',false,'fehler','Runde ohne Wörter'); end if;
  if r.spione[case when dn_bot_hinweis.team = 'rot' then 1 else 2 end] is not null then return jsonb_build_object('ok',false,'fehler','Dieses Team gibt seine Hinweise selbst'); end if;
  zustand := dn_bot_hinweis.team || ':' || array_to_string(r.aufgedeckt, ',');
  if r.bot_cache->>'zustand' = zustand then return jsonb_build_object('ok', true) || (r.bot_cache->'hinweis'); end if;
  benutzt := coalesce(r.bot_cache->'benutzt', '[]'::jsonb);
  gegner := case when dn_bot_hinweis.team = 'rot' then 'blau' else 'rot' end;
  for b, n in
    with offen as (select r.woerter[k] wort, r.karte[k] farbe from generate_series(1, 25) k where not r.aufgedeckt[k]),
    tags as (
      select g.begriff, x.wort from privat.dn_begriffe g, unnest(g.woerter) x(wort)
      union select e.key, jsonb_array_elements_text(e.value) from privat.inhalte i, jsonb_each(coalesce(i.daten->'begriffe', '{}'::jsonb)) e where i.schluessel = 'woerter_extra' and jsonb_typeof(e.value) = 'array'),
    zaehl as (
      select t.begriff, count(*) filter (where o.farbe = dn_bot_hinweis.team) eigen, count(*) filter (where o.farbe = gegner) fremd,
        count(*) filter (where o.farbe = 'neutral') neutral, count(*) filter (where o.farbe = 'kater') kater
      from tags t join offen o on privat.dn_norm(o.wort) = privat.dn_norm(t.wort) group by t.begriff),
    erlaubt as (
      select z.*, (benutzt ? z.begriff) alt from zaehl z where z.kater = 0 and z.eigen >= 1
        and not exists (select 1 from offen o where privat.dn_konflikt(z.begriff, o.wort))),
    sicher as (select * from erlaubt where fremd = 0 or dn_bot_hinweis.stufe = 'leicht'),
    wahl as (select * from sicher union all select * from erlaubt where not exists (select 1 from sicher)),
    m as (select max(eigen) mx from wahl)
    select w.begriff, least(w.eigen, 9)::int from wahl w, m
    order by w.alt,
      case dn_bot_hinweis.stufe when 'leicht' then 0 when 'mittel' then (case when w.eigen >= m.mx - 1 then 1 else 0 end) else w.eigen end desc,
      case when dn_bot_hinweis.stufe = 'leicht' then 0 else w.neutral end,
      case when dn_bot_hinweis.stufe = 'mittel' then w.eigen else 0 end desc,
      random()
    limit 1
  loop hinweis := jsonb_build_object('wort', b, 'zahl', n); end loop;
  if hinweis is null then
    select jsonb_build_object('wort', f, 'zahl', 1) into hinweis from unnest(array['Rätsel', 'Bauchgefühl', 'Zufallstreffer', 'Geheimnis']) f
    where not exists (select 1 from generate_series(1, 25) k where not r.aufgedeckt[k] and privat.dn_konflikt(f, r.woerter[k])) limit 1;
  end if;
  update privat.dn_runde x set bot_cache = jsonb_build_object('zustand', zustand, 'hinweis', hinweis, 'benutzt', benutzt || jsonb_build_array(hinweis->>'wort')) where x.raum = dn_bot_hinweis.raum;
  return jsonb_build_object('ok', true) || hinweis;
end $$;
revoke all on function public.dn_bot_hinweis(text, text, text) from public, anon;
grant execute on function public.dn_bot_hinweis(text, text, text) to authenticated;
