-- Ab und zu fragt der Chat nach einer Nachricht „Kennst du eigentlich Mo…?“ (Mortal Kombat = exen, sonst Bluff)
alter table privat.chat alter column user_id drop not null;
alter table privat.chat add column if not exists bot boolean not null default false;

create or replace function privat.chat_json(c privat.chat) returns jsonb language sql stable security definer set search_path to ''
as $$ select jsonb_build_object('id',c.id,'text',c.text,'zeit',c.zeit,'von',c.user_id,'bot',c.bot,
  'name',case when c.bot then 'Exclusive.' else coalesce((select nullif(m.name,'') from privat.mitglieder m where m.user_id = c.user_id),'Mitglied') end,
  'titel',(select m.titel from privat.mitglieder m where m.user_id = c.user_id)) $$;

create or replace function public.chat_senden(text text)
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare t text := trim(chat_senden.text); wer text; frage text;
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  if t = '' then return jsonb_build_object('ok',false,'fehler','Nachricht ist leer'); end if;
  if char_length(t) > 2000 then return jsonb_build_object('ok',false,'fehler','Höchstens 2000 Zeichen'); end if;
  if (select count(*) from privat.chat c where c.user_id = auth.uid() and c.zeit > now() - interval '1 minute') >= 20 then
    return jsonb_build_object('ok',false,'fehler','Zu viele Nachrichten, kurz warten'); end if;
  insert into privat.chat (user_id, text) values (auth.uid(), t);
  -- etwa jede 20. Nachricht, höchstens einmal pro Stunde
  if random() < 0.05 and not exists (select 1 from privat.chat c where c.bot and c.zeit > now() - interval '1 hour') then
    select coalesce(nullif(m.name,''),'du') into wer from privat.mitglieder m where m.user_id = auth.uid();
    frage := (array['Mortal Kombat','Mortal Kombat','Modern Family','Mortadella','Monopoly'])[1 + floor(random()*5)::int];
    insert into privat.chat (user_id, text, bot) values (null,
      format('%s, kennst du eigentlich %s?%s', wer, frage, case when frage = 'Mortal Kombat' then ' Exen!' else ' Glück gehabt.' end), true);
  end if;
  return jsonb_build_object('ok',true);
end $function$;
