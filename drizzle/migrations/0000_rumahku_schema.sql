
create table public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  cover_url text,
  invite_code text not null unique default upper(substr(md5(random()::text),1,6)),
  created_at timestamptz not null default now()
);
create table public.family_members (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  user_id uuid unique,
  name text not null,
  relation text not null default 'Anak',
  role text not null default 'child' check (role in ('parent','child')),
  generation text not null default 'inti',
  birth_year int,
  is_head boolean not null default false,
  is_pet boolean not null default false,
  avatar_url text,
  created_at timestamptz not null default now()
);
create or replace function public.my_family_id() returns uuid language sql stable security definer set search_path=public as $$ select family_id from public.family_members where user_id = auth.uid() limit 1 $$;
create or replace function public.my_member_id() returns uuid language sql stable security definer set search_path=public as $$ select id from public.family_members where user_id = auth.uid() limit 1 $$;
create or replace function public.is_parent() returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from public.family_members where user_id = auth.uid() and role='parent') $$;
revoke execute on function public.my_family_id(), public.my_member_id(), public.is_parent() from public, anon;
grant execute on function public.my_family_id(), public.my_member_id(), public.is_parent() to authenticated;

create table public.wallets (id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families(id) on delete cascade, name text not null, kind text not null default 'Bank', label text not null default 'Rekening keluarga', card_type text not null default 'DEBIT', last4 text not null default upper(substr(md5(random()::text),1,4)), initial_balance numeric not null default 0, owner_member_id uuid references public.family_members(id) on delete set null, color text not null default 'terra', sort int not null default 0, created_at timestamptz not null default now());
create table public.categories (id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families(id) on delete cascade, name text not null, kind text not null default 'expense', budget numeric not null default 0);
create table public.transactions (id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families(id) on delete cascade, wallet_id uuid not null references public.wallets(id) on delete cascade, to_wallet_id uuid references public.wallets(id) on delete cascade, category_id uuid references public.categories(id) on delete set null, type text not null check (type in ('income','expense','transfer')), amount numeric not null check (amount > 0), fee numeric not null default 0, note text not null default '', date date not null default current_date, member_id uuid references public.family_members(id) on delete set null, created_at timestamptz not null default now());
create table public.bills (id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families(id) on delete cascade, name text not null, kind text not null default 'tagihan' check (kind in ('tagihan','utang','cicilan')), amount numeric not null default 0, due_date date, paid boolean not null default false, created_at timestamptz not null default now());
create table public.goals (id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families(id) on delete cascade, name text not null, category text not null default 'Umum', owner_member_id uuid references public.family_members(id) on delete set null, target numeric not null check (target > 0), saved numeric not null default 0, monthly numeric not null default 0, deadline date, created_at timestamptz not null default now());
create table public.events (id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families(id) on delete cascade, title text not null, note text not null default '', start_at timestamptz not null, end_at timestamptz not null, kind text not null default 'Acara', member_id uuid references public.family_members(id) on delete set null, done boolean not null default false, created_by uuid references public.family_members(id) on delete set null);
create table public.tasks (id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families(id) on delete cascade, title text not null, assignee_id uuid references public.family_members(id) on delete set null, repeat text not null default 'Harian', due_date date not null default current_date, xp int not null default 5, status text not null default 'todo' check (status in ('todo','pending','done','skipped')), done_at timestamptz, created_at timestamptz not null default now());
create table public.messages (id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families(id) on delete cascade, member_id uuid references public.family_members(id) on delete set null, body text not null, pinned boolean not null default false, read_by uuid[] not null default '{}', created_at timestamptz not null default now());
create table public.requests (id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families(id) on delete cascade, member_id uuid references public.family_members(id) on delete set null, title text not null, category text not null default 'Kebutuhan Pribadi', amount numeric not null default 0, reason text not null default '', status text not null default 'pending' check (status in ('pending','approved','rejected','bought','saved')), decided_by text, created_at timestamptz not null default now());
create table public.arisan (id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families(id) on delete cascade, name text not null, amount numeric not null default 0, period text not null default 'Bulanan', next_date date, participants text[] not null default '{}', received int not null default 0, created_at timestamptz not null default now());
create table public.journals (id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families(id) on delete cascade, member_id uuid references public.family_members(id) on delete set null, body text not null, visibility text not null default 'Keluarga' check (visibility in ('Keluarga','Pribadi')), created_at timestamptz not null default now());

do $$ declare t text; begin
 foreach t in array array['families','family_members','wallets','categories','transactions','bills','goals','events','tasks','messages','requests','arisan','journals'] loop
  execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  execute format('grant all on public.%I to service_role', t);
  execute format('alter table public.%I enable row level security', t);
 end loop;
end $$;

create policy fam_read on public.families for select to authenticated using (id = public.my_family_id());
create policy fam_upd on public.families for update to authenticated using (id = public.my_family_id() and public.is_parent());
create policy mem_read on public.family_members for select to authenticated using (family_id = public.my_family_id());
create policy mem_ins on public.family_members for insert to authenticated with check (family_id = public.my_family_id() and public.is_parent() and user_id is null);
create policy mem_upd on public.family_members for update to authenticated using (family_id = public.my_family_id() and public.is_parent());
create policy mem_del on public.family_members for delete to authenticated using (family_id = public.my_family_id() and public.is_parent() and user_id is distinct from auth.uid());

create policy w_read on public.wallets for select to authenticated using (family_id = public.my_family_id() and (public.is_parent() or owner_member_id = public.my_member_id()));
create policy w_write on public.wallets for all to authenticated using (family_id = public.my_family_id() and public.is_parent()) with check (family_id = public.my_family_id() and public.is_parent());
create policy c_read on public.categories for select to authenticated using (family_id = public.my_family_id());
create policy c_write on public.categories for all to authenticated using (family_id = public.my_family_id() and public.is_parent()) with check (family_id = public.my_family_id() and public.is_parent());
create policy t_read on public.transactions for select to authenticated using (family_id = public.my_family_id() and (public.is_parent() or wallet_id in (select id from public.wallets where owner_member_id = public.my_member_id())));
create policy t_ins on public.transactions for insert to authenticated with check (family_id = public.my_family_id() and (public.is_parent() or (type <> 'transfer' and wallet_id in (select id from public.wallets where owner_member_id = public.my_member_id()))));
create policy t_del on public.transactions for delete to authenticated using (family_id = public.my_family_id() and (public.is_parent() or (member_id = public.my_member_id() and wallet_id in (select id from public.wallets where owner_member_id = public.my_member_id()))));
create policy b_all on public.bills for all to authenticated using (family_id = public.my_family_id() and public.is_parent()) with check (family_id = public.my_family_id() and public.is_parent());
create policy g_read on public.goals for select to authenticated using (family_id = public.my_family_id() and (public.is_parent() or owner_member_id = public.my_member_id()));
create policy g_ins on public.goals for insert to authenticated with check (family_id = public.my_family_id() and (public.is_parent() or owner_member_id = public.my_member_id()));
create policy g_upd on public.goals for update to authenticated using (family_id = public.my_family_id() and (public.is_parent() or owner_member_id = public.my_member_id()));
create policy g_del on public.goals for delete to authenticated using (family_id = public.my_family_id() and public.is_parent());
create policy r_read on public.requests for select to authenticated using (family_id = public.my_family_id() and (public.is_parent() or member_id = public.my_member_id()));
create policy r_ins on public.requests for insert to authenticated with check (family_id = public.my_family_id() and member_id = public.my_member_id() and status = 'pending');
create policy r_upd on public.requests for update to authenticated using (family_id = public.my_family_id() and public.is_parent());
create policy r_del on public.requests for delete to authenticated using (family_id = public.my_family_id() and (public.is_parent() or (member_id = public.my_member_id() and status='pending')));
create policy j_read on public.journals for select to authenticated using (family_id = public.my_family_id() and (visibility='Keluarga' or member_id = public.my_member_id()));
create policy j_ins on public.journals for insert to authenticated with check (family_id = public.my_family_id() and member_id = public.my_member_id());
create policy j_mod on public.journals for update to authenticated using (member_id = public.my_member_id());
create policy j_del on public.journals for delete to authenticated using (member_id = public.my_member_id());
do $$ declare t text; begin
 foreach t in array array['events','tasks','messages','arisan'] loop
  execute format('create policy %I on public.%I for all to authenticated using (family_id = public.my_family_id()) with check (family_id = public.my_family_id())', t||'_all', t);
 end loop;
end $$;

create or replace function public.create_family(_family text, _name text, _relation text) returns uuid language plpgsql security definer set search_path=public as $$
declare fid uuid; mid uuid; begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if exists(select 1 from family_members where user_id = auth.uid()) then raise exception 'Kamu sudah tergabung di keluarga'; end if;
  insert into families(name) values (_family) returning id into fid;
  insert into family_members(family_id,user_id,name,relation,role,is_head) values (fid,auth.uid(),_name,_relation,'parent',true) returning id into mid;
  insert into wallets(family_id,name,kind,label,card_type,color,sort) values (fid,'Rekening Utama','Bank','Rekening keluarga','DEBIT','terra',0),(fid,'Dompet Harian','Tunai','Rekening keluarga','TUNAI','clay',1);
  insert into categories(family_id,name,kind,budget) values (fid,'Belanja Bulanan','expense',0),(fid,'Makan & Minum','expense',0),(fid,'Transportasi','expense',0),(fid,'Pendidikan','expense',0),(fid,'Tagihan','expense',0),(fid,'Hiburan & Rekreasi','expense',0),(fid,'Donasi','expense',0),(fid,'Gaji','income',0),(fid,'Pemasukan Lain','income',0);
  return fid;
end $$;
create or replace function public.join_family(_code text, _name text, _relation text) returns uuid language plpgsql security definer set search_path=public as $$
declare fid uuid; begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if exists(select 1 from family_members where user_id = auth.uid()) then raise exception 'Kamu sudah tergabung di keluarga'; end if;
  select id into fid from families where invite_code = upper(trim(_code));
  if fid is null then raise exception 'Kode undangan tidak ditemukan'; end if;
  insert into family_members(family_id,user_id,name,relation,role) values (fid,auth.uid(),_name,_relation,'child');
  return fid;
end $$;
revoke execute on function public.create_family(text,text,text), public.join_family(text,text,text) from public, anon;
grant execute on function public.create_family(text,text,text), public.join_family(text,text,text) to authenticated;

alter publication supabase_realtime add table public.messages, public.transactions, public.tasks, public.requests, public.events;
