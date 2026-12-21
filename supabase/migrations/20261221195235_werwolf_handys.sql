-- Werwolf mit Handys: Mitspieler treten mit ihrem Konto einem Raum bei, sehen nur die eigene Rolle und stimmen ab.
-- Tabellen nur über SECURITY DEFINER-RPCs erreichbar (Schema privat ist nicht freigegeben). Räume sind nach 2 Tagen weg.
create table privat.werwolf_raum (
  raum text primary key check (raum ~ '^\d{4}$'),
  leiter uuid not null,
  stand jsonb not null default '{}'::jsonb,   -- öffentlicher Stand (wie am Beamer)
  abstimmung text,                            -- z. B. 'tag-2', 'wolf-2', 'bm-1'; null = keine
  geaendert timestamptz not null default now()
);
create table privat.werwolf_spieler (
  raum text not null references privat.werwolf_raum on delete cascade,
  user_id uuid not null,
  name text not null,
  spieler_id int,          -- Nummer im Spiel der Spielleitung
  rolle text,
  lebt boolean not null default true,
  bm boolean not null default false,
  primary key (raum, user_id)
);
create table privat.werwolf_stimme (
  raum text not null references privat.werwolf_raum on delete cascade,
  abstimmung text not null,
  user_id uuid not null,
  ziel int,                -- spieler_id oder null = niemand
  zeit timestamptz not null default now(),
  primary key (raum, abstimmung, user_id)
);
alter table privat.werwolf_raum enable row level security;
alter table privat.werwolf_spieler enable row level security;
alter table privat.werwolf_stimme enable row level security;

-- Spielleitung: Raum belegen (eigener oder älter als 12 h)
create or replace function public.werwolf_raum_anlegen(raum text) returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  delete from privat.werwolf_raum r where r.geaendert < now() - interval '2 days';
  insert into privat.werwolf_raum as r (raum, leiter) values (werwolf_raum_anlegen.raum, auth.uid())
  on conflict on constraint werwolf_raum_pkey do update set leiter = auth.uid(), geaendert = now()
    where r.leiter = auth.uid() or r.geaendert < now() - interval '12 hours';
  if not exists (select 1 from privat.werwolf_raum r where r.raum = werwolf_raum_anlegen.raum and r.leiter = auth.uid()) then
    return jsonb_build_object('ok',false,'fehler','Raum belegt'); end if;
  return jsonb_build_object('ok',true);
end $$;

-- Spielleitung: Stand, offene Abstimmung und Rollen der Handy-Spieler setzen
create or replace function public.werwolf_sync(raum text, stand jsonb, abstimmung text, spieler jsonb) returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if not exists (select 1 from privat.werwolf_raum r where r.raum = werwolf_sync.raum and r.leiter = auth.uid()) then
    return jsonb_build_object('ok',false,'fehler','Nicht Spielleitung dieses Raums'); end if;
  update privat.werwolf_raum r set stand = werwolf_sync.stand, abstimmung = werwolf_sync.abstimmung, geaendert = now() where r.raum = werwolf_sync.raum;
  update privat.werwolf_spieler s set spieler_id = (x->>'id')::int, rolle = x->>'rolle', lebt = coalesce((x->>'lebt')::boolean, true), bm = coalesce((x->>'bm')::boolean, false)
    from jsonb_array_elements(coalesce(werwolf_sync.spieler, '[]'::jsonb)) x
    where s.raum = werwolf_sync.raum and s.user_id = (x->>'uid')::uuid;
  -- Wer nicht (mehr) im Spiel ist, verliert Rolle und Nummer
  update privat.werwolf_spieler s set spieler_id = null, rolle = null
    where s.raum = werwolf_sync.raum and not exists (select 1 from jsonb_array_elements(coalesce(werwolf_sync.spieler, '[]'::jsonb)) x where (x->>'uid')::uuid = s.user_id);
  return jsonb_build_object('ok',true);
end $$;

-- Spielleitung: Beigetretene und Stimmen der offenen Abstimmung
create or replace function public.werwolf_teilnehmer(raum text) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare r privat.werwolf_raum;
begin
  select * into r from privat.werwolf_raum x where x.raum = werwolf_teilnehmer.raum and x.leiter = auth.uid();
  if r.raum is null then return jsonb_build_object('ok',false,'fehler','Nicht Spielleitung dieses Raums'); end if;
  return jsonb_build_object('ok',true,
    'spieler', coalesce((select jsonb_agg(jsonb_build_object('uid',s.user_id,'name',s.name,'id',s.spieler_id) order by s.name) from privat.werwolf_spieler s where s.raum = r.raum),'[]'::jsonb),
    'stimmen', coalesce((select jsonb_agg(jsonb_build_object('uid',v.user_id,'ziel',v.ziel)) from privat.werwolf_stimme v where v.raum = r.raum and v.abstimmung = r.abstimmung),'[]'::jsonb));
end $$;

-- Spielleitung: Mitspieler aus dem Raum nehmen
create or replace function public.werwolf_entfernen(raum text, uid uuid) returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if not exists (select 1 from privat.werwolf_raum r where r.raum = werwolf_entfernen.raum and r.leiter = auth.uid()) then
    return jsonb_build_object('ok',false,'fehler','Nicht Spielleitung dieses Raums'); end if;
  delete from privat.werwolf_spieler s where s.raum = werwolf_entfernen.raum and s.user_id = uid;
  return jsonb_build_object('ok',true);
end $$;

-- Mitspieler: beitreten (mit Spitznamen) und austreten
create or replace function public.werwolf_beitreten(raum text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare m privat.mitglieder := privat.ich();
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  if not exists (select 1 from privat.werwolf_raum r where r.raum = werwolf_beitreten.raum) then return jsonb_build_object('ok',false,'fehler','Diesen Raum gibt es nicht'); end if;
  insert into privat.werwolf_spieler (raum, user_id, name) values (werwolf_beitreten.raum, auth.uid(), coalesce(nullif(trim(m.name),''),'Mitglied'))
  on conflict do nothing;
  return jsonb_build_object('ok',true);
end $$;

create or replace function public.werwolf_austreten(raum text) returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  delete from privat.werwolf_spieler s where s.raum = werwolf_austreten.raum and s.user_id = auth.uid();
  return jsonb_build_object('ok',true);
end $$;

-- Mitspieler: eigener Stand. Rolle nur die eigene; Werwölfe sehen die anderen Werwölfe und deren Nachtstimmen.
create or replace function public.werwolf_mein(raum text) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare r privat.werwolf_raum; s privat.werwolf_spieler; art text; darf boolean;
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  select * into r from privat.werwolf_raum x where x.raum = werwolf_mein.raum;
  if r.raum is null then return jsonb_build_object('ok',false,'fehler','Diesen Raum gibt es nicht'); end if;
  select * into s from privat.werwolf_spieler x where x.raum = r.raum and x.user_id = auth.uid();
  art := split_part(r.abstimmung, '-', 1);
  darf := s.user_id is not null and s.spieler_id is not null and s.lebt and (art in ('tag','bm') or (art = 'wolf' and s.rolle = 'werwolf'));
  return jsonb_build_object('ok',true, 'stand', r.stand, 'dabei', s.user_id is not null,
    'ich', case when s.user_id is null then null else jsonb_build_object('name',s.name,'id',s.spieler_id,'rolle',s.rolle,'lebt',s.lebt,'bm',s.bm) end,
    'abstimmung', case when r.abstimmung is null then null else jsonb_build_object('art',art,'darf',darf,
      'meine', (select jsonb_build_object('ziel', v.ziel) from privat.werwolf_stimme v where v.raum = r.raum and v.abstimmung = r.abstimmung and v.user_id = auth.uid())) end,
    'rudel', case when s.rolle = 'werwolf' then coalesce((select jsonb_agg(jsonb_build_object('name',w.name,'lebt',w.lebt,
        'ziel', case when art = 'wolf' then (select v.ziel from privat.werwolf_stimme v where v.raum = r.raum and v.abstimmung = r.abstimmung and v.user_id = w.user_id) end))
      from privat.werwolf_spieler w where w.raum = r.raum and w.rolle = 'werwolf'),'[]'::jsonb) end);
end $$;

-- Mitspieler: abstimmen (Ziel = spieler_id, null = niemand); nur wer gerade darf
create or replace function public.werwolf_stimmen(raum text, ziel int) returns jsonb language plpgsql security definer set search_path to '' as $$
declare r privat.werwolf_raum; s privat.werwolf_spieler; art text;
begin
  select * into r from privat.werwolf_raum x where x.raum = werwolf_stimmen.raum;
  select * into s from privat.werwolf_spieler x where x.raum = werwolf_stimmen.raum and x.user_id = auth.uid();
  art := split_part(r.abstimmung, '-', 1);
  if r.abstimmung is null then return jsonb_build_object('ok',false,'fehler','Gerade läuft keine Abstimmung'); end if;
  if s.user_id is null or s.spieler_id is null or not s.lebt or not (art in ('tag','bm') or (art = 'wolf' and s.rolle = 'werwolf')) then
    return jsonb_build_object('ok',false,'fehler','Du darfst gerade nicht abstimmen'); end if;
  insert into privat.werwolf_stimme as v (raum, abstimmung, user_id, ziel) values (r.raum, r.abstimmung, auth.uid(), werwolf_stimmen.ziel)
  on conflict on constraint werwolf_stimme_pkey do update set ziel = excluded.ziel, zeit = now();
  return jsonb_build_object('ok',true);
end $$;

revoke all on function public.werwolf_raum_anlegen(text), public.werwolf_sync(text,jsonb,text,jsonb), public.werwolf_teilnehmer(text), public.werwolf_entfernen(text,uuid),
  public.werwolf_beitreten(text), public.werwolf_austreten(text), public.werwolf_mein(text), public.werwolf_stimmen(text,int) from public, anon;
grant execute on function public.werwolf_raum_anlegen(text), public.werwolf_sync(text,jsonb,text,jsonb), public.werwolf_teilnehmer(text), public.werwolf_entfernen(text,uuid),
  public.werwolf_beitreten(text), public.werwolf_austreten(text), public.werwolf_mein(text), public.werwolf_stimmen(text,int) to authenticated;
