-- Wer bin ich: Zettel je Raum und Person. Den eigenen Begriff liefert die Datenbank erst, wenn er erraten ist.
-- Nur über SECURITY DEFINER-RPCs erreichbar, kein Log (Spieldaten), Zettel nach 2 Tagen weg.
create table privat.wbi_zettel (
  raum text not null check (raum ~ '^\d{4}$'),
  fuer uuid not null,
  von uuid not null,
  begriff text not null check (char_length(begriff) between 1 and 80),
  erraten boolean not null default false,
  erstellt timestamptz not null default now(),
  primary key (raum, fuer)
);
alter table privat.wbi_zettel enable row level security;

create or replace function public.wbi_schreiben(raum text, fuer uuid, begriff text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare b text := btrim(wbi_schreiben.begriff);
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  if wbi_schreiben.fuer = auth.uid() then return jsonb_build_object('ok',false,'fehler','Den eigenen Zettel schreiben andere'); end if;
  if char_length(b) not between 1 and 80 then return jsonb_build_object('ok',false,'fehler','Begriff mit 1 bis 80 Zeichen'); end if;
  delete from privat.wbi_zettel z where z.erstellt < now() - interval '2 days';
  insert into privat.wbi_zettel as z (raum, fuer, von, begriff) values (wbi_schreiben.raum, wbi_schreiben.fuer, auth.uid(), b)
  on conflict on constraint wbi_zettel_pkey do update set begriff = excluded.begriff, erraten = false, erstellt = now() where z.von = auth.uid();
  return jsonb_build_object('ok', found);
end $$;

-- Zufallszettel: die Datenbank zieht aus der mitgeschickten Liste, sodass niemand weiß, was drauf steht.
-- Geht auch für den eigenen Zettel (alleine spielen); lesen lässt er sich wie jeder eigene Zettel erst nach dem Erraten.
create or replace function public.wbi_zufall(raum text, fuer uuid, auswahl text[]) returns jsonb language plpgsql security definer set search_path to '' as $$
declare b text;
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  select btrim(x) into b from unnest(wbi_zufall.auswahl) x where char_length(btrim(x)) between 1 and 80 order by random() limit 1;
  if b is null then return jsonb_build_object('ok',false,'fehler','Keine Begriffe zur Auswahl'); end if;
  delete from privat.wbi_zettel z where z.erstellt < now() - interval '2 days';
  insert into privat.wbi_zettel as z (raum, fuer, von, begriff) values (wbi_zufall.raum, wbi_zufall.fuer, auth.uid(), b)
  on conflict on constraint wbi_zettel_pkey do update set begriff = excluded.begriff, erraten = false, erstellt = now() where z.von = auth.uid();
  return jsonb_build_object('ok', found);
end $$;

-- Alle Zettel des Raums; beim eigenen fehlt der Begriff, solange er nicht erraten ist.
create or replace function public.wbi_laden(raum text) returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  return jsonb_build_object('ok', true, 'zettel', coalesce((
    select jsonb_agg(jsonb_build_object(
      'fuer', z.fuer, 'von', z.von, 'erraten', z.erraten,
      'begriff', case when z.fuer = auth.uid() and not z.erraten then null else z.begriff end))
    from privat.wbi_zettel z where z.raum = wbi_laden.raum), '[]'::jsonb));
end $$;

-- Erraten (oder beim eigenen Zettel: aufgeben), wert = false nimmt es zurück.
create or replace function public.wbi_erraten(raum text, fuer uuid, wert boolean default true) returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  update privat.wbi_zettel z set erraten = wbi_erraten.wert where z.raum = wbi_erraten.raum and z.fuer = wbi_erraten.fuer;
  return jsonb_build_object('ok', found);
end $$;

-- Neues Spiel: alle Zettel des Raums weg.
create or replace function public.wbi_zuruecksetzen(raum text) returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  delete from privat.wbi_zettel z where z.raum = wbi_zuruecksetzen.raum;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.wbi_schreiben(text, uuid, text), public.wbi_zufall(text, uuid, text[]), public.wbi_laden(text), public.wbi_erraten(text, uuid, boolean), public.wbi_zuruecksetzen(text) from public, anon;
grant execute on function public.wbi_schreiben(text, uuid, text), public.wbi_zufall(text, uuid, text[]), public.wbi_laden(text), public.wbi_erraten(text, uuid, boolean), public.wbi_zuruecksetzen(text) to authenticated;
