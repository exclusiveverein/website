-- Die ganze Seite ist nur für freigeschaltete Mitglieder: Turnierdaten, Sieger und Töpfe nicht mehr öffentlich lesbar
do $$
declare t text;
begin
  foreach t in array array['turniere','teams','spiele','verlauf','sieger'] loop
    execute format('drop policy if exists "lesen" on public.%I', t);
    execute format('create policy "lesen" on public.%I for select to authenticated using (public.ist_mitglied())', t);
    execute format('revoke select on public.%I from anon', t);
  end loop;
end $$;

drop policy if exists "entwurf lesen" on public.topf_entwurf;
create policy "entwurf lesen" on public.topf_entwurf for select to authenticated using (public.ist_mitglied());
revoke select on public.topf_entwurf from anon;

-- Schreib-RPCs ohne Anmeldung sperren
revoke execute on function public.offen(text, jsonb) from anon, public;
grant execute on function public.offen(text, jsonb) to authenticated;
revoke execute on function public.topf_entwurf_speichern(text, text, text[], text[], text[]) from anon, public;
grant execute on function public.topf_entwurf_speichern(text, text, text[], text[], text[]) to authenticated;
