-- Werwolf: Spielleitung kann Handy-Spieler umbenennen (Name kommt mit dem Sync, vor Spielbeginn über werwolf_umbenennen)
create or replace function public.werwolf_sync(raum text, stand jsonb, abstimmung text, spieler jsonb) returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if not exists (select 1 from privat.werwolf_raum r where r.raum = werwolf_sync.raum and r.leiter = auth.uid()) then
    return jsonb_build_object('ok',false,'fehler','Nicht Spielleitung dieses Raums'); end if;
  update privat.werwolf_raum r set stand = werwolf_sync.stand, abstimmung = werwolf_sync.abstimmung, geaendert = now() where r.raum = werwolf_sync.raum;
  update privat.werwolf_spieler s set spieler_id = (x->>'id')::int, rolle = x->>'rolle', lebt = coalesce((x->>'lebt')::boolean, true), bm = coalesce((x->>'bm')::boolean, false),
      name = coalesce(nullif(left(trim(x->>'name'), 40), ''), s.name)
    from jsonb_array_elements(coalesce(werwolf_sync.spieler, '[]'::jsonb)) x
    where s.raum = werwolf_sync.raum and s.user_id = (x->>'uid')::uuid;
  update privat.werwolf_spieler s set spieler_id = null, rolle = null
    where s.raum = werwolf_sync.raum and not exists (select 1 from jsonb_array_elements(coalesce(werwolf_sync.spieler, '[]'::jsonb)) x where (x->>'uid')::uuid = s.user_id);
  return jsonb_build_object('ok',true);
end $$;

create or replace function public.werwolf_umbenennen(raum text, uid uuid, name text) returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if not exists (select 1 from privat.werwolf_raum r where r.raum = werwolf_umbenennen.raum and r.leiter = auth.uid()) then
    return jsonb_build_object('ok',false,'fehler','Nicht Spielleitung dieses Raums'); end if;
  if coalesce(trim(werwolf_umbenennen.name), '') = '' then return jsonb_build_object('ok',false,'fehler','Name fehlt'); end if;
  update privat.werwolf_spieler s set name = left(trim(werwolf_umbenennen.name), 40) where s.raum = werwolf_umbenennen.raum and s.user_id = uid;
  return jsonb_build_object('ok',true);
end $$;
revoke all on function public.werwolf_umbenennen(text, uuid, text) from public, anon;
grant execute on function public.werwolf_umbenennen(text, uuid, text) to authenticated;
