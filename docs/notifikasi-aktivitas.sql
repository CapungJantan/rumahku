-- Catatan aktivitas keluarga untuk notifikasi di Beranda. Dijalankan lewat Lovable.
create table public.activity_log (
  id bigint generated always as identity primary key,
  family_id uuid not null references public.families(id) on delete cascade,
  actor_id uuid references public.family_members(id) on delete set null,
  owner_member_id uuid,
  entity text not null,
  record_id uuid not null,
  action text not null check (action in ('insert','update','delete')),
  tx_type text,
  title text not null default '',
  amount numeric,
  created_at timestamptz not null default clock_timestamp()
);
create index activity_log_family_idx on public.activity_log (family_id, id desc);
alter table public.activity_log enable row level security;
revoke all on public.activity_log from anon, authenticated;
grant select on public.activity_log to authenticated;
grant all on public.activity_log to service_role;
-- Orang tua melihat semua; anak hanya aktivitasnya sendiri atau yang menyangkut dompet/goal miliknya.
create policy al_read on public.activity_log for select to authenticated using (
  family_id = public.my_family_id()
  and (public.is_parent() or actor_id = public.my_member_id() or owner_member_id = public.my_member_id())
);

create or replace function public.log_activity() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  j jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  o jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) end;
  fid uuid := (j->>'family_id')::uuid;
  owner uuid;
  nominal numeric;
begin
  -- Perubahan urutan atau hitungan otomatis bukan aktivitas anggota.
  if tg_op = 'UPDATE' and (o - 'sort' - 'paid_count') = (j - 'sort' - 'paid_count') then return null; end if;
  -- Keluarga sedang dihapus.
  if not exists (select 1 from families where id = fid) then return null; end if;

  if tg_table_name = 'transactions' then
    select owner_member_id into owner from wallets where id = (j->>'wallet_id')::uuid;
    -- Terhapus karena dompetnya dihapus: cukup dicatat sekali pada dompet.
    if tg_op = 'DELETE' and not found then return null; end if;
  elsif tg_table_name = 'wishlist_items' then
    owner := (j->>'member_id')::uuid;
  else
    owner := (j->>'owner_member_id')::uuid;
  end if;

  nominal := coalesce(j->>'amount', j->>'target', j->>'total', j->>'price', j->>'initial_balance')::numeric;

  insert into activity_log (family_id, actor_id, owner_member_id, entity, record_id, action, tx_type, title, amount)
  values (fid, public.my_member_id(), owner, tg_table_name, (j->>'id')::uuid, lower(tg_op),
    case when tg_table_name = 'transactions' then j->>'type' end,
    coalesce(nullif(j->>'name', ''), nullif(j->>'party', ''), nullif(j->>'note', ''), ''),
    nullif(nominal, 0));
  return null;
end $$;
revoke all on function public.log_activity() from public, anon, authenticated;

do $$ declare t text; begin
  foreach t in array array['transactions','wallets','goals','bills','debts','installments','wishlist_items'] loop
    execute format('create trigger log_activity after insert or update or delete on public.%I for each row execute function public.log_activity()', t);
  end loop;
end $$;

alter publication supabase_realtime add table public.activity_log;
