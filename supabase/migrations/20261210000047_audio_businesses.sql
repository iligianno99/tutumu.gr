-- New business type: car audio and multimedia shops (Ηχοσυστήματα), with its own job kind.
insert into public.job_kinds (kind, due_label, job_label, months, is_due, position)
values ('audio', 'Ηχοσύστημα', 'Εγκατάσταση ηχοσυστήματος / πολυμέσων', 0, false, 19)
on conflict (kind) do nothing;

insert into public.business_type_kinds (business_type, kind)
values ('Ηχοσυστήματα', 'audio'), ('Ηχοσυστήματα', 'repair'), ('Ηχοσυστήματα', 'custom')
on conflict do nothing;

-- Reserve the new type slug so no business slug equals it.
create or replace function public.unique_business_slug(base text) returns text
language plpgsql security definer set search_path = public as $$
declare s text := coalesce(nullif(public.slugify(base), ''), 'epixeirisi'); n int := 1; c text;
begin
  c := s;
  while exists (select 1 from businesses where slug = c)
     or c in ('synergeio','detailing','ilektrologeio','elastika','plyntirio','fanopoieio','ichosystimata') loop
    n := n + 1; c := s || '-' || n;
  end loop;
  return c;
end $$;
