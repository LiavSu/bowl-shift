-- ============================================================
-- BowlShift - סכמת מסד נתונים
-- להרצה ב-Supabase Dashboard > SQL Editor
-- ============================================================

-- תפקידים אפשריים
create type public.role_type as enum (
  'דלפק',
  'קפיטריה',
  'מטבח',
  'לייזר',
  'מלצר',
  'פיקולו'
);

-- טבלת העובדים - הישות היחידה במסד הנתונים
create table public.employees (
  id              uuid primary key default gen_random_uuid(),
  full_name       text not null check (length(trim(full_name)) > 0),
  role_priority_1 public.role_type not null,
  role_priority_2 public.role_type,
  role_priority_3 public.role_type,
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  -- עדיפויות לא יכולות לחזור על עצמן
  constraint distinct_priorities check (
    (role_priority_2 is null or role_priority_2 <> role_priority_1)
    and (role_priority_3 is null or (role_priority_3 <> role_priority_1 and role_priority_3 <> role_priority_2))
  )
);

-- עדכון אוטומטי של updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger employees_set_updated_at
  before update on public.employees
  for each row execute function public.set_updated_at();

-- ============================================================
-- אבטחה: Row Level Security
-- רק משתמש מחובר (המנהל) רשאי לקרוא ולשנות
-- ============================================================
alter table public.employees enable row level security;

create policy "authenticated_select" on public.employees
  for select to authenticated using (true);

create policy "authenticated_insert" on public.employees
  for insert to authenticated with check (true);

create policy "authenticated_update" on public.employees
  for update to authenticated using (true) with check (true);

create policy "authenticated_delete" on public.employees
  for delete to authenticated using (true);
