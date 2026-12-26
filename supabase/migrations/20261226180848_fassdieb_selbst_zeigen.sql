-- Fassdieb: Menschen wählen ihre Karte immer selbst, auch wenn nur eine passt.
-- So verrät die Wartezeit nicht, wie viele passende Karten jemand hat. Bots zeigen weiter sofort.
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
revoke all on function privat.fd_verdacht(text, int, int, text[]) from public, anon, authenticated;
