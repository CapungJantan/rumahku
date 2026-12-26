create table public.installments (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default public.my_family_id() references public.families(id) on delete cascade,
  wallet_id uuid references public.wallets(id) on delete set null,
  name text not null,
  amount numeric not null check (amount > 0),
  start_date date not null,
  start_count int not null default 0,
  paid_count int not null default 0,
  tenor int check (tenor > 0),
  created_at timestamptz not null default now()
);
alter table public.installments enable row level security;
grant select, insert, update, delete on public.installments to authenticated;
create policy installments_all on public.installments for all to authenticated
  using (family_id = public.my_family_id() and public.is_parent())
  with check (family_id = public.my_family_id() and public.is_parent()
    and (wallet_id is null or exists (select 1 from public.wallets w where w.id = wallet_id and w.family_id = public.my_family_id())));

-- Potong semua cicilan yang jatuh tempo. Aman dipanggil berulang.
create or replace function public.process_installments(_family uuid default null) returns int
language plpgsql security definer set search_path=public as $$
declare r public.installments; due date; bal numeric; n int := 0;
  today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if auth.uid() is not null then
    if not public.is_parent() then return 0; end if;
    _family := public.my_family_id();
  end if;
  for r in select * from installments where _family is null or family_id = _family for update loop
    loop
      exit when r.wallet_id is null or r.paid_count >= coalesce(r.tenor, 2147483647);
      due := (r.start_date + make_interval(months => r.paid_count - r.start_count))::date;
      exit when due > today;
      perform 1 from wallets where id = r.wallet_id for update;
      select w.initial_balance + coalesce(sum(case
          when t.wallet_id = w.id and t.type = 'income' then t.amount
          when t.wallet_id = w.id then -(t.amount + t.fee)
          else t.amount end), 0) into bal
        from wallets w left join transactions t on t.wallet_id = w.id or t.to_wallet_id = w.id
        where w.id = r.wallet_id group by w.id;
      exit when bal < r.amount;
      insert into transactions (family_id, wallet_id, type, amount, note, date)
        values (r.family_id, r.wallet_id, 'expense', r.amount, 'Cicilan: ' || r.name, due);
      r.paid_count := r.paid_count + 1;
      update installments set paid_count = r.paid_count where id = r.id;
      n := n + 1;
    end loop;
  end loop;
  return n;
end $$;
revoke all on function public.process_installments(uuid) from public, anon;
grant execute on function public.process_installments(uuid) to authenticated;

-- Otomatis harian 00:05 WIB, walau aplikasi tidak dibuka
create extension if not exists pg_cron;
select cron.schedule('rumahku-cicilan', '5 17 * * *', 'select public.process_installments()');
