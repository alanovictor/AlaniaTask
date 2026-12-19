-- Subáreas: um nível só (área › subárea).
-- color nulo numa subárea = herda a cor da área-mãe.

alter table public.areas add column if not exists parent_id uuid references public.areas (id) on delete set null;
alter table public.areas alter column color drop not null;

alter table public.areas drop constraint if exists areas_color_required;
alter table public.areas add constraint areas_color_required check (parent_id is not null or color is not null);

create index if not exists areas_parent_idx on public.areas (parent_id) where parent_id is not null;

-- Regras: mesma conta, sem auto-referência, mãe precisa ser área principal,
-- e uma área que já tem subáreas não pode virar subárea.
create or replace function public.check_area_parent()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.parent_id is null then
    return new;
  end if;
  if new.parent_id = new.id then
    raise exception 'area cannot be its own parent';
  end if;
  if not exists (
    select 1 from public.areas p
    where p.id = new.parent_id and p.user_id = new.user_id and p.parent_id is null
  ) then
    raise exception 'parent must be a top-level area of the same user';
  end if;
  if exists (select 1 from public.areas c where c.parent_id = new.id) then
    raise exception 'an area with subareas cannot become a subarea';
  end if;
  return new;
end;
$$;

drop trigger if exists check_area_parent on public.areas;
create trigger check_area_parent
  before insert or update of parent_id on public.areas
  for each row execute function public.check_area_parent();

-- Ao excluir uma área-mãe, as subáreas viram áreas principais
-- e ficam com a cor que estavam usando.
create or replace function public.release_subareas()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.areas
     set parent_id = null,
         color = coalesce(color, old.color)
   where parent_id = old.id;
  return old;
end;
$$;

drop trigger if exists release_subareas on public.areas;
create trigger release_subareas
  before delete on public.areas
  for each row execute function public.release_subareas();
