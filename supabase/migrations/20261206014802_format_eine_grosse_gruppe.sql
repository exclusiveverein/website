-- Mehr Gruppenspiele: bis 8 Teams eine Gruppe (jeder gegen jeden), Top 4 ins Halbfinale.
-- Muss zu src/lib/format.ts passen.
create or replace function privat.format(teams int, out gruppen int, out weiter int) language sql immutable as $$
  select case when teams <= 2 then 0 when teams <= 8 then 1 when teams <= 11 then 2 else 4 end,
         case when teams <= 2 then 0 when teams = 3 then 2 when teams <= 8 then 4 else 2 end
$$;
