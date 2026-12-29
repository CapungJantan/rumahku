-- Catatan aktivitas keluarga untuk notifikasi di Beranda. Dijalankan lewat Lovable; aman dijalankan ulang.
create table if not exists public.activity_log (
  id bigint generated always as identity primary key,
  family_id uuid not null references public.families(id) on delete cascade,
  actor_id uuid references public.family_members(id) on delete set null,
  owner_member_id uuid,
  entity text not null,
  record_id uuid not null,
  action text not null check (action in ('insert','update','delete')),
  tx_type text,
  title text not null default '',
  shared boolean not null default false,
  created_at timestamptz not null default clock_timestamp()
);
alter table public.activity_log add column if not exists shared boolean not null default false;
create index if not exists activity_log_family_idx on public.activity_log (family_id, id desc);
alter table public.activity_log enable row level security;
revoke all on public.activity_log from anon, authenticated;
grant select on public.activity_log to authenticated;
grant all on public.activity_log to service_role;
-- Agenda, tugas, chat, jurnal keluarga, anggota, dsb. (shared) terlihat semua anggota.
-- Keuangan: orang tua melihat semua; anak hanya miliknya.
drop policy if exists al_read on public.activity_log;
create policy al_read on public.activity_log for select to authenticated using (
  family_id = public.my_family_id()
  and (shared or public.is_parent() or actor_id = public.my_member_id() or owner_member_id = public.my_member_id())
);

create or replace function public.log_activity() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  j jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  o jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) end;
  fid uuid := coalesce(j->>'family_id', j->>'id')::uuid;
  owner uuid;
begin
  -- Jurnal pribadi tidak pernah dicatat.
  if j->>'visibility' = 'Pribadi' then return null; end if;
  -- Abaikan bila yang berubah hanya urutan, hitungan otomatis, tanda dibaca,
  -- atau kolom *_id yang dikosongkan karena data rujukannya dihapus.
  if tg_op = 'UPDATE' and not exists (
    select 1 from jsonb_each(j - 'sort' - 'paid_count' - 'read_by') n
    where n.value is distinct from o -> n.key and not (n.value = 'null'::jsonb and n.key like '%\_id')
  ) then return null; end if;
  -- Keluarga sedang dihapus.
  if not exists (select 1 from families where id = fid) then return null; end if;

  if tg_table_name = 'transactions' then
    select owner_member_id into owner from wallets where id = (j->>'wallet_id')::uuid;
    -- Terhapus karena dompetnya dihapus: cukup dicatat sekali pada dompet.
    if tg_op = 'DELETE' and not found then return null; end if;
  elsif tg_table_name in ('wishlist_items', 'requests') then
    owner := (j->>'member_id')::uuid;
  else
    owner := (j->>'owner_member_id')::uuid;
  end if;

  insert into activity_log (family_id, actor_id, owner_member_id, entity, record_id, action, tx_type, title, shared)
  values (fid, public.my_member_id(), owner, tg_table_name, (j->>'id')::uuid, lower(tg_op),
    case when tg_table_name = 'transactions' then j->>'type' end,
    -- Isi chat dan jurnal sengaja tidak disalin.
    coalesce(nullif(j->>'title', ''), nullif(j->>'name', ''), nullif(j->>'party', ''), nullif(j->>'item', ''), nullif(j->>'note', ''), ''),
    tg_table_name in ('events', 'tasks', 'messages', 'journals', 'arisan', 'family_members', 'families', 'categories'));
  return null;
end $$;
revoke all on function public.log_activity() from public, anon, authenticated;

do $$ declare t text; begin
  foreach t in array array['transactions','wallets','goals','bills','debts','installments','wishlist_items',
                           'assets','asset_expenses','categories','arisan',
                           'events','tasks','requests','messages','journals','family_members','families'] loop
    -- Tabel yang belum dibuat (mis. menu Aset belum diaktifkan) dilewati.
    continue when to_regclass('public.' || t) is null;
    execute format('drop trigger if exists log_activity on public.%I', t);
    execute format('create trigger log_activity after %s on public.%I for each row execute function public.log_activity()',
      case when t = 'families' then 'update' else 'insert or update or delete' end, t);
  end loop;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'activity_log') then
    alter publication supabase_realtime add table public.activity_log;
  end if;
end $$;
