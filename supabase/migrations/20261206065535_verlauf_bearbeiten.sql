-- Verlaufseinträge eines Turniers bearbeiten oder löschen, nur für den Vorstand
create or replace function public.verlauf_aktion(was text, d jsonb)
 returns jsonb language plpgsql security definer set search_path to ''
as $$
begin
  if not public.ist_mitglied(true) then return jsonb_build_object('ok',false,'fehler','Nur für den Vorstand'); end if;
  case was
  when 'aendern' then
    if coalesce(trim(d->>'text'),'') = '' then return jsonb_build_object('ok',false,'fehler','Text ist leer'); end if;
    update public.verlauf v set text = left(trim(d->>'text'),300) where v.id = (d->>'id')::bigint;
  when 'loeschen' then
    delete from public.verlauf v where v.id = (d->>'id')::bigint;
  else return jsonb_build_object('ok',false,'fehler','Unbekannte Aktion');
  end case;
  if not found then return jsonb_build_object('ok',false,'fehler','Eintrag nicht gefunden'); end if;
  return jsonb_build_object('ok',true);
exception when others then return jsonb_build_object('ok',false,'fehler',sqlerrm);
end $$;
revoke all on function public.verlauf_aktion(text, jsonb) from public, anon;
grant execute on function public.verlauf_aktion(text, jsonb) to authenticated;
