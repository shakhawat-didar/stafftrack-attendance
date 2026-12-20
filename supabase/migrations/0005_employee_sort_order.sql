-- Add sort_order column to employees for custom drag-and-drop serial ordering
alter table public.employees
  add column if not exists sort_order integer not null default 0;

with ranked as (
  select
    id,
    row_number() over (order by status asc, full_name asc) as rn
  from public.employees
)
update public.employees e
set sort_order = r.rn
from ranked r
where e.id = r.id and e.sort_order = 0;

create index if not exists idx_employees_sort_order
  on public.employees (sort_order asc, full_name asc);
