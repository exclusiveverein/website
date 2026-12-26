-- Tote Werwölfe sehen weiter, wer im Rudel war, aber nicht mehr, wen das Rudel nachts wählt (Agenten-Test).
create or replace function public.werwolf_mein(raum text) returns jsonb language plpgsql stable security definer set search_path to '' as $function$
declare r privat.werwolf_raum; s privat.werwolf_spieler; art text;
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  select * into r from privat.werwolf_raum x where x.raum = werwolf_mein.raum;
  if r.raum is null then return jsonb_build_object('ok',false,'fehler','Diesen Raum gibt es nicht'); end if;
  select * into s from privat.werwolf_spieler x where x.raum = r.raum and x.user_id = auth.uid();
  art := split_part(r.abstimmung, '-', 1);
  return jsonb_build_object('ok',true, 'stand', r.stand, 'dabei', s.user_id is not null,
    'ich', case when s.user_id is null then null else jsonb_build_object('name',s.name,'id',s.spieler_id,'rolle',s.rolle,'lebt',s.lebt,'bm',s.bm,'geheim',s.geheim) end,
    'abstimmung', case when r.abstimmung is null then null else jsonb_build_object('art',art,'darf',privat.werwolf_darf(r.abstimmung, s),
      'meine', (select jsonb_build_object('ziel', v.ziel, 'daten', v.daten) from privat.werwolf_stimme v where v.raum = r.raum and v.abstimmung = r.abstimmung and v.user_id = auth.uid())) end,
    'rudel', case when s.rolle = 'werwolf' then coalesce((select jsonb_agg(jsonb_build_object('name',w.name,'lebt',w.lebt,
        'ziel', case when art = 'wolf' and s.lebt then (select v.ziel from privat.werwolf_stimme v where v.raum = r.raum and v.abstimmung = r.abstimmung and v.user_id = w.user_id) end))
      from privat.werwolf_spieler w where w.raum = r.raum and w.rolle = 'werwolf'),'[]'::jsonb) end);
end $function$;
