-- Chat: eigener Spitzname und alle Spitznamen freigeschalteter Mitglieder für @-Erwähnungen
CREATE OR REPLACE FUNCTION public.chat_laden(vor bigint DEFAULT NULL::bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  return jsonb_build_object('ok',true,'ich',auth.uid(),'admin',public.ist_mitglied(true),
    'name', (select m.name from privat.mitglieder m where m.user_id = auth.uid()),
    'namen', case when chat_laden.vor is null then coalesce((
      select jsonb_agg(m.name order by lower(m.name)) from privat.mitglieder m
      where m.status = 'aktiv' and coalesce(trim(m.name), '') <> ''), '[]'::jsonb) end,
    'liste',coalesce((
    select jsonb_agg(privat.chat_json(c) order by c.id) from (
      select * from privat.chat x where chat_laden.vor is null or x.id < chat_laden.vor order by x.id desc limit 50) c),'[]'::jsonb));
end $function$;
