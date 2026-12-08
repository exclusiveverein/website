-- Log: alles, was über die Webseite geändert wird, mit Zeit und wer es war. Lesen nur der Vorstand.
-- Datenbank-Änderungen schreiben Trigger, Dateien (Galerie, Gruppenbilder, Sticker) meldet die Seite über log_eintragen.
create table privat.log (
  id bigint generated always as identity primary key,
  zeit timestamptz not null default now(),
  user_id uuid,
  wer text not null,
  bereich text not null,
  text text not null,
  details jsonb,
  buendel text
);
create index log_zeit on privat.log (id desc);
create index log_bereich on privat.log (bereich, id desc);
alter table privat.log enable row level security;

create or replace function privat.log_wer() returns text language sql stable security definer set search_path to '' as $$
  select coalesce((select m.name from privat.mitglieder m where m.user_id = auth.uid()),
    case when auth.uid() is null then 'Direkt in der Datenbank' else 'Unbekanntes Konto' end)
$$;

create or replace function privat.log_schreiben(bereich text, text text, details jsonb default null, buendel text default null)
returns void language plpgsql security definer set search_path to '' as $$
declare alt bigint;
begin
  -- Viele kleine Änderungen hintereinander (z. B. Töpfe tippen) zu einem Eintrag bündeln
  if buendel is not null then
    select l.id into alt from privat.log l
      where l.buendel = log_schreiben.buendel and l.user_id is not distinct from auth.uid() and l.zeit > now() - interval '15 minutes'
      order by l.id desc limit 1;
    if alt is not null then
      update privat.log l set zeit = now(), text = log_schreiben.text, details = log_schreiben.details where l.id = alt;
      return;
    end if;
  end if;
  insert into privat.log (user_id, wer, bereich, text, details, buendel)
  values (auth.uid(), privat.log_wer(), log_schreiben.bereich, left(log_schreiben.text, 500), log_schreiben.details, log_schreiben.buendel);
end $$;

-- Geänderte Felder als {feld: [vorher, nachher]}
create or replace function privat.log_diff(alt jsonb, neu jsonb, ohne text[] default '{}')
returns jsonb language sql immutable set search_path to '' as $$
  select nullif(coalesce(jsonb_object_agg(k, jsonb_build_array(alt->k, neu->k)), '{}'::jsonb), '{}'::jsonb)
  from jsonb_object_keys(neu) k
  where k <> all(ohne) and (alt->k) is distinct from (neu->k)
$$;

create or replace function privat.log_kurz(t text, n int default 80) returns text language sql immutable set search_path to '' as $$
  select case when length(t) > n then left(t, n - 1) || '…' else t end
$$;

create or replace function privat.log_tage(t date[]) returns text language sql immutable set search_path to '' as $$
  select coalesce(string_agg(to_char(x, 'DD.MM.'), ', ' order by x), '–') from unnest(t) x
$$;

create or replace function privat.log_foto(pfad text) returns text language sql immutable set search_path to '' as $$
  select case when pfad like 'gruppenbilder/%' then 'Gruppenbild ' || replace(regexp_replace(pfad, '^.*/|\.[^.]+$', '', 'g'), '-', '/')
    else 'Foto ' || pfad end
$$;

create or replace function privat.log_trigger() returns trigger language plpgsql security definer set search_path to '' as $$
declare
  a jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  r jsonb := coalesce(n, a);
  d jsonb := case when tg_op = 'UPDATE' then privat.log_diff(a, n, array['geaendert']) end;
  t text; b text; x text;
  plus date[]; minus date[];
begin
  if tg_op = 'UPDATE' and d is null then return null; end if;
  case tg_table_name
  when 'anwesenheit' then
    b := 'Anwesenheit';
    if tg_op = 'INSERT' then t := format('%s zur Liste hinzugefügt (%s)', r->>'name', privat.log_tage(new.tage));
    elsif tg_op = 'DELETE' then t := format('%s von der Liste entfernt', r->>'name');
    elsif d ? 'name' then t := format('%s umbenannt in %s', a->>'name', n->>'name');
    else
      plus := array(select unnest(new.tage) except select unnest(old.tage));
      minus := array(select unnest(old.tage) except select unnest(new.tage));
      t := format('%s: %s', r->>'name', concat_ws(', ',
        case when cardinality(plus) > 0 then 'da am ' || privat.log_tage(plus) end,
        case when cardinality(minus) > 0 then 'nicht da am ' || privat.log_tage(minus) end));
    end if;
  when 'sprueche' then
    b := 'Sprüche';
    t := format('%s: „%s“', case tg_op when 'INSERT' then 'Spruch eingetragen' when 'DELETE' then 'Spruch gelöscht' else 'Spruch geändert' end, privat.log_kurz(r->>'text'));
  when 'spruch_stimmen' then
    b := 'Sprüche';
    select privat.log_kurz(s.text, 50) into x from privat.sprueche s where s.id = (r->>'spruch_id')::bigint;
    if x is null then return null; end if; -- Stimmen eines gelöschten Spruchs
    t := format('%s für „%s“', case when tg_op = 'DELETE' then 'Stimme zurückgenommen' when (n->>'wert')::int > 0 then 'Hochgestimmt' else 'Runtergestimmt' end, x);
  when 'chat' then
    if tg_op <> 'DELETE' then return null; end if; -- der Chat selbst ist sein eigener Verlauf
    b := 'Chat';
    select m.name into x from privat.mitglieder m where m.user_id = old.user_id;
    t := format('Nachricht von %s gelöscht: „%s“', coalesce(x, case when old.bot then 'Bot' else 'unbekannt' end), privat.log_kurz(r->>'text'));
  when 'foto_kommentare' then
    b := 'Fotos';
    t := format('%s zu %s: „%s“', case tg_op when 'INSERT' then 'Kommentar' when 'DELETE' then 'Kommentar gelöscht' else 'Kommentar geändert' end, privat.log_foto(r->>'pfad'), privat.log_kurz(r->>'text', 60));
  when 'foto_reaktionen' then
    b := 'Fotos';
    t := format('%s %s zu %s', case when tg_op = 'DELETE' then 'Reaktion zurückgenommen:' else 'Reaktion' end, r->>'emoji', privat.log_foto(r->>'pfad'));
  when 'foto_titel' then
    b := 'Fotos';
    t := case when tg_op = 'DELETE' then format('Titel von %s entfernt', privat.log_foto(r->>'pfad'))
      else format('Titel von %s: „%s“', privat.log_foto(r->>'pfad'), r->>'titel') end;
  when 'inhalte' then
    b := 'Inhalte';
    t := format('%s %s', case r->>'schluessel'
      when 'termine' then 'Termine' when 'orte' then 'Orte' when 'chronik' then 'Chronik' when 'lage' then 'Kartenpunkte'
      when 'zeiten' then 'Chronik-Zeiten' when 'silvester' then 'Silvester-Ablauf' when 'jhv' then 'Jahreshauptversammlung'
      when 'wanderung' then 'Bierwanderung' when 'regeln' then 'Spielregeln' when 'texte' then 'Texte' else r->>'schluessel' end,
      case tg_op when 'INSERT' then 'angelegt' when 'DELETE' then 'gelöscht' else 'geändert' end);
    d := null; -- Inhalte können groß sein
  when 'intern' then
    b := 'Aktuelles';
    t := case when coalesce(trim(r->>'text'), '') = '' then 'Aktuelles geleert' else format('Aktuelles geändert: „%s“', privat.log_kurz(r->>'text')) end;
    d := null;
  when 'mitglieder' then
    b := 'Mitglieder';
    if tg_op = 'INSERT' then t := format('Neues Konto: %s', r->>'name');
    elsif tg_op = 'DELETE' then t := format('Konto gelöscht: %s', r->>'name');
    else t := format('%s: %s', r->>'name', concat_ws(', ',
      case when d ? 'status' then format('Status %s → %s', a->>'status', n->>'status') end,
      case when d ? 'rolle' then format('Rolle %s → %s', a->>'rolle', n->>'rolle') end,
      case when d ? 'titel' then format('Titel „%s“', coalesce(n->>'titel', '')) end,
      case when d ? 'name' then format('Name vorher %s', a->>'name') end));
    end if;
  when 'dokumente' then
    b := 'Unterlagen';
    t := format('Dokument %s: %s', case tg_op when 'INSERT' then 'hinzugefügt' when 'DELETE' then 'entfernt' else 'geändert' end, r->>'titel');
  when 'config' then
    b := 'Einstellungen';
    t := 'Einstellungen geändert: ' || coalesce((select string_agg(case k when 'teamspeak' then 'TeamSpeak' when 'dokument_schluessel' then 'Dokumentschlüssel'
      when 'pin_hash' then 'Leitungs-PIN' when 'mail_geheimnis' then 'Mail-Absicherung' else k end, ', ') from jsonb_object_keys(coalesce(d, '{}')) k), 'neu angelegt');
    d := null; -- nie Geheimnisse ins Log
  when 'sieger' then
    b := 'Ewige Sieger';
    t := format('%s: %s %s, %s: %s', case tg_op when 'INSERT' then 'Sieger eingetragen' when 'DELETE' then 'Sieger gelöscht' else 'Sieger geändert' end,
      r->>'wettbewerb', to_char((r->>'datum')::date, 'YYYY'), coalesce(nullif(r->>'treffen', ''), '–'), r->>'sieger');
  when 'turniere' then
    b := 'Turniere';
    if tg_op = 'INSERT' then t := format('Turnier angelegt: %s', r->>'name');
    elsif tg_op = 'DELETE' then t := format('Turnier gelöscht: %s', r->>'name');
    elsif d ? 'status' and d - 'status' = '{}'::jsonb then return null; -- Statuswechsel steht schon im Turnierverlauf
    else t := format('Turnier %s geändert', r->>'name');
    end if;
  when 'verlauf' then
    b := 'Turniere';
    select tu.name into x from public.turniere tu where tu.id = (r->>'turnier_id')::uuid;
    t := format('%s%s: %s', case tg_op when 'INSERT' then '' when 'DELETE' then 'Verlauf gelöscht, ' else 'Verlauf bearbeitet, ' end, coalesce(x, 'Turnier'), privat.log_kurz(r->>'text', 120));
    d := case when tg_op = 'UPDATE' then privat.log_diff(a, n, array['vorher']) end;
  when 'topf_entwurf' then
    perform privat.log_schreiben('Töpfe', format('Töpfe %s %s bearbeitet: %s in Topf 1, %s in Topf 2', initcap(r->>'spiel'), r->>'gt',
      coalesce(cardinality(new.topf1), 0), coalesce(cardinality(new.topf2), 0)), null, 'topf:' || (r->>'gt') || ':' || (r->>'spiel'));
    return null;
  else return null;
  end case;
  perform privat.log_schreiben(b, t, d);
  return null;
end $$;

create trigger log after insert or update or delete on privat.anwesenheit for each row execute function privat.log_trigger();
create trigger log after insert or update or delete on privat.sprueche for each row execute function privat.log_trigger();
create trigger log after insert or update or delete on privat.spruch_stimmen for each row execute function privat.log_trigger();
create trigger log after delete on privat.chat for each row execute function privat.log_trigger();
create trigger log after insert or update or delete on privat.foto_kommentare for each row execute function privat.log_trigger();
create trigger log after insert or update or delete on privat.foto_reaktionen for each row execute function privat.log_trigger();
create trigger log after insert or update or delete on privat.foto_titel for each row execute function privat.log_trigger();
create trigger log after insert or update or delete on privat.inhalte for each row execute function privat.log_trigger();
create trigger log after insert or update or delete on privat.intern for each row execute function privat.log_trigger();
create trigger log after insert or update or delete on privat.mitglieder for each row execute function privat.log_trigger();
create trigger log after insert or update or delete on privat.dokumente for each row execute function privat.log_trigger();
create trigger log after update on privat.config for each row execute function privat.log_trigger();
create trigger log after insert or update or delete on public.sieger for each row execute function privat.log_trigger();
create trigger log after insert or update or delete on public.turniere for each row execute function privat.log_trigger();
create trigger log after insert or update or delete on public.verlauf for each row execute function privat.log_trigger();
create trigger log after insert or update on public.topf_entwurf for each row execute function privat.log_trigger();

-- Dateien melden: nur freigeschaltete Mitglieder, nur feste Bereiche
create or replace function public.log_eintragen(bereich text, text text)
returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  if bereich not in ('Fotos', 'Galerie', 'Gruppenbilder', 'Sticker') then return jsonb_build_object('ok',false,'fehler','Unbekannter Bereich'); end if;
  perform privat.log_schreiben(bereich, left(coalesce(log_eintragen.text, ''), 300));
  return jsonb_build_object('ok',true);
end $$;

-- Lesen: Vorstand, je 100 Einträge, optional nach Bereich und Suchtext
create or replace function public.log_laden(vor bigint default null, bereich text default null, suche text default null)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if not public.ist_mitglied(true) then return jsonb_build_object('ok',false,'fehler','Nur für den Vorstand'); end if;
  return jsonb_build_object('ok',true,
    'bereiche', coalesce((select jsonb_agg(x.bereich order by x.bereich) from (select distinct l.bereich from privat.log l) x), '[]'::jsonb),
    'liste', coalesce((select jsonb_agg(jsonb_build_object('id',l.id,'zeit',l.zeit,'wer',l.wer,'bereich',l.bereich,'text',l.text,'details',l.details) order by l.id desc)
      from (select * from privat.log l
        where (log_laden.vor is null or l.id < log_laden.vor)
          and (log_laden.bereich is null or l.bereich = log_laden.bereich)
          and (log_laden.suche is null or l.text ilike '%' || log_laden.suche || '%' or l.wer ilike '%' || log_laden.suche || '%')
        order by l.id desc limit 100) l), '[]'::jsonb));
end $$;

revoke all on function public.log_eintragen(text, text), public.log_laden(bigint, text, text) from public, anon;
grant execute on function public.log_eintragen(text, text), public.log_laden(bigint, text, text) to authenticated;
revoke all on function privat.log_schreiben(text, text, jsonb, text), privat.log_trigger(), privat.log_wer() from public, anon, authenticated;
