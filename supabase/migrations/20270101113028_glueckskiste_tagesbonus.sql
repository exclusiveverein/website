-- glueck_stand nennt auch die Höhe des Tagesbonus, damit die Seite sie anzeigen kann.
create or replace function public.glueck_stand() returns jsonb language plpgsql security definer set search_path to '' as $$
declare uid uuid := auth.uid(); k jsonb := privat.glueck_katalog(); summe numeric; bonus int;
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok', false, 'fehler', 'Nur für Mitglieder'); end if;
  bonus := privat.glueck_gutschrift(uid, 'login');
  select sum((g->>'gewicht')::numeric) into summe from jsonb_array_elements(coalesce(k->'gewinne', '[]')) g;
  return jsonb_build_object('ok', true, 'bonus', bonus, 'tagesbonus', coalesce((k->>'bonus')::int, 100),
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
