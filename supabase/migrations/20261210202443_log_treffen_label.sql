-- Log: Inhalte-Schlüssel „treffen“ (Treffen-Seiten) lesbar benennen
do $$
declare src text; alt text := $a$when 'texte' then 'Texte'$a$;
begin
  select pg_get_functiondef('privat.log_trigger'::regproc) into src;
  if position(alt in src) = 0 then raise exception 'log_trigger: Stelle nicht gefunden'; end if;
  execute replace(src, alt, $n$when 'texte' then 'Texte' when 'treffen' then 'Treffen-Seiten' when 'zimmer' then 'Zimmerverteilung'$n$);
end $$;
