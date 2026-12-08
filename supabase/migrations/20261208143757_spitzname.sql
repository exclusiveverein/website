-- Spitzname und voller Name: "name" ist ab jetzt der Spitzname, der überall angezeigt wird.
-- "voller_name" (Vor- und Nachname) sieht nur der Vorstand in der Verwaltung, zur Prüfung neuer Konten.
alter table privat.mitglieder add column if not exists voller_name text not null default '';

create or replace function privat.neues_konto() returns trigger language plpgsql security definer set search_path to '' as $$
begin
  insert into privat.mitglieder(user_id, name, voller_name) values (new.id,
    left(trim(coalesce(nullif(new.raw_user_meta_data->>'spitzname',''), new.raw_user_meta_data->>'name', '')), 40),
    left(trim(coalesce(new.raw_user_meta_data->>'voller_name', new.raw_user_meta_data->>'name', '')), 80))
  on conflict do nothing;
  return new;
end $$;

create or replace function public.mitglieder_liste() returns jsonb language plpgsql security definer set search_path to '' as $$
declare m privat.mitglieder := privat.ich();
begin
  if m.status is distinct from 'aktiv' or m.rolle <> 'admin' then return jsonb_build_object('ok',false,'fehler','Nur für Admins'); end if;
  return jsonb_build_object('ok',true,'liste',(select coalesce(jsonb_agg(jsonb_build_object(
      'id',x.user_id,'name',x.name,'voller_name',x.voller_name,'email',u.email,'status',x.status,'rolle',x.rolle,'titel',x.titel,'seit',x.created_at)
      order by (x.status='wartend') desc, lower(x.name)),'[]')
    from privat.mitglieder x join auth.users u on u.id=x.user_id));
end $$;

-- Spitzname und vollen Namen ändern: Vorstand
create or replace function public.mitglied_namen(ziel uuid, name text, voller_name text) returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if not public.ist_mitglied(true) then return jsonb_build_object('ok',false,'fehler','Nur für den Vorstand'); end if;
  if coalesce(trim(mitglied_namen.name),'') = '' then return jsonb_build_object('ok',false,'fehler','Spitzname fehlt'); end if;
  update privat.mitglieder x set name = left(trim(mitglied_namen.name), 40), voller_name = left(trim(coalesce(mitglied_namen.voller_name, '')), 80) where x.user_id = ziel;
  if not found then return jsonb_build_object('ok',false,'fehler','Konto nicht gefunden'); end if;
  return jsonb_build_object('ok',true);
end $$;
revoke all on function public.mitglied_namen(uuid, text, text) from public, anon;
grant execute on function public.mitglied_namen(uuid, text, text) to authenticated;

-- Mail an den Vorstand: mit vollem Namen zur Prüfung
create or replace function public.mail_neues_konto(geheimnis text, uid uuid) returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if geheimnis is null or geheimnis is distinct from (select c.mail_geheimnis from privat.config c limit 1) then
    return jsonb_build_object('ok', false); end if;
  return (select jsonb_build_object('ok', true, 'name', m.name, 'voller_name', m.voller_name, 'email', u.email, 'wartend', (select count(*) from privat.mitglieder where status = 'wartend'))
          from privat.mitglieder m join auth.users u on u.id = m.user_id where m.user_id = uid);
end $$;

-- Log: Spitzname und voller Name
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
    if tg_op = 'INSERT' then t := format('Neues Konto: %s%s', r->>'name', case when coalesce(r->>'voller_name','') not in ('', r->>'name') then ' (' || (r->>'voller_name') || ')' else '' end);
    elsif tg_op = 'DELETE' then t := format('Konto gelöscht: %s', r->>'name');
    else t := format('%s: %s', r->>'name', concat_ws(', ',
      case when d ? 'status' then format('Status %s → %s', a->>'status', n->>'status') end,
      case when d ? 'rolle' then format('Rolle %s → %s', a->>'rolle', n->>'rolle') end,
      case when d ? 'titel' then format('Titel „%s“', coalesce(n->>'titel', '')) end,
      case when d ? 'name' then format('Spitzname vorher %s', a->>'name') end,
      case when d ? 'voller_name' then format('voller Name %s', coalesce(nullif(n->>'voller_name',''), 'entfernt')) end));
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

