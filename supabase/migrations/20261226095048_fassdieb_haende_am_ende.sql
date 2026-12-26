-- Fassdieb: Am Ende sehen alle, wer welche Karten hatte.
create or replace function privat.fd_oeffentlich(r privat.fd_runde) returns jsonb language sql stable set search_path to '' as $$
  select jsonb_build_object('ok', true, 'runde', r.runde, 'dran', r.dran, 'zug', r.zug, 'raus', to_jsonb(r.raus), 'ende', r.ende, 'sieger', r.sieger,
    'verdaechtige', to_jsonb(r.verdaechtige), 'offen', to_jsonb(r.offen), 'plaetze', r.plaetze,
    'anzahl', (select jsonb_agg(jsonb_array_length(h) order by n) from jsonb_array_elements(r.haende) with ordinality x(h, n)),
    'warte', case when r.warte is null then null else jsonb_build_object('von', r.warte->'von', 'zeiger', r.warte->'zeiger', 'seit', r.warte->'seit') end,
    'verlauf', coalesce((select jsonb_agg(e - 'gezeigt' order by n) from jsonb_array_elements(r.verlauf) with ordinality x(e, n)), '[]'::jsonb),
    'loesung', case when r.ende then to_jsonb(r.loesung) else null end,
    'haende', case when r.ende then r.haende else null end)
$$;
