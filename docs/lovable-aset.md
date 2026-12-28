# Aktifkan database menu Aset

Sesuai AGENTS.md, skema database diubah lewat Lovable. Tempel pesan ini beserta SQL di bawahnya ke editor Lovable:

> Jalankan SQL berikut sebagai migrasi baru tanpa mengubah isinya, lalu perbarui tipe Supabase.

```sql
create table public.assets (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default public.my_family_id() references public.families(id) on delete cascade,
  category text not null check (category in ('emas','properti','kendaraan','investasi','elektronik','lainnya')),
  name text not null check (length(btrim(name)) > 0),
  value numeric not null default 0 check (value >= 0),
  buy_value numeric not null default 0 check (buy_value >= 0),
  buy_date date,
  gold_grams numeric not null default 0 check (gold_grams >= 0),
  gold_karat int not null default 24 check (gold_karat between 1 and 24),
  note text not null default '',
  created_at timestamptz not null default now()
);
create index assets_family_idx on public.assets (family_id, created_at desc);

create table public.asset_expenses (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default public.my_family_id() references public.families(id) on delete cascade,
  asset_id uuid not null references public.assets(id) on delete cascade,
  kind text not null check (kind in ('maintenance','pajak')),
  item text not null check (length(btrim(item)) > 0),
  cost numeric not null default 0 check (cost >= 0),
  due_date date,
  note text not null default '',
  status text not null default 'usulan' check (status in ('usulan','selesai')),
  done_at date,
  transaction_id uuid references public.transactions(id) on delete set null,
  created_at timestamptz not null default now()
);
create index asset_expenses_family_idx on public.asset_expenses (family_id, created_at desc);
create index asset_expenses_asset_idx on public.asset_expenses (asset_id);

grant select, insert, update, delete on public.assets, public.asset_expenses to authenticated;
grant all on public.assets, public.asset_expenses to service_role;
alter table public.assets enable row level security;
alter table public.asset_expenses enable row level security;

create policy assets_parent on public.assets for all to authenticated
  using (family_id = public.my_family_id() and public.is_parent())
  with check (family_id = public.my_family_id() and public.is_parent());
create policy asset_expenses_parent on public.asset_expenses for all to authenticated
  using (family_id = public.my_family_id() and public.is_parent())
  with check (family_id = public.my_family_id() and public.is_parent()
    and exists (select 1 from public.assets a where a.id = asset_id and a.family_id = public.my_family_id()));

-- Tandai selesai; bila dompet dipilih, pengeluaran tercatat dalam satu transaksi database.
create or replace function public.complete_asset_expense(_id uuid, _wallet uuid, _date date)
returns void language plpgsql security invoker set search_path = public as $$
declare e public.asset_expenses; a_name text; tx uuid;
begin
  if not public.is_parent() then raise exception 'Hanya orang tua'; end if;
  select * into e from asset_expenses where id = _id and family_id = public.my_family_id() for update;
  if not found then raise exception 'Catatan tidak ditemukan'; end if;
  if e.status = 'selesai' then raise exception 'Catatan sudah selesai'; end if;
  if _wallet is not null and e.cost > 0 then
    if not exists (select 1 from wallets where id = _wallet and family_id = e.family_id) then
      raise exception 'Dompet tidak ditemukan';
    end if;
    select name into a_name from assets where id = e.asset_id;
    insert into transactions (family_id, member_id, wallet_id, type, amount, note, date)
      values (e.family_id, public.my_member_id(), _wallet, 'expense', e.cost,
        case when e.kind = 'pajak' then 'Pajak ' else 'Perawatan ' end || a_name || ': ' || e.item, _date)
      returning id into tx;
  end if;
  update asset_expenses set status = 'selesai', done_at = _date, transaction_id = tx where id = e.id;
end $$;
revoke all on function public.complete_asset_expense(uuid, uuid, date) from public, anon;
grant execute on function public.complete_asset_expense(uuid, uuid, date) to authenticated;
```
