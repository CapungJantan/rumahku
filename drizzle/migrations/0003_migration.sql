create table public.debts (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  direction text not null default 'hutang' check (direction in ('hutang','piutang')),
  party text not null,
  total numeric not null default 0 check (total >= 0),
  paid numeric not null default 0 check (paid >= 0),
  installment numeric not null default 0,
  installment_count integer not null default 0,
  installment_paid integer not null default 0,
  borrowed_on date,
  due_date date,
  remind_days integer not null default 3,
  note text not null default '',
  created_at timestamptz not null default now()
);
alter table public.debts enable row level security;
grant select, insert, update, delete on public.debts to authenticated;
create policy debts_all on public.debts for all to authenticated
  using (family_id = public.my_family_id() and public.is_parent())
  with check (family_id = public.my_family_id() and public.is_parent());