create table public.wishlist_items (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  member_id uuid references public.family_members(id) on delete set null,
  name text not null check (length(btrim(name)) > 0),
  price numeric not null default 0 check (price >= 0),
  note text not null default '',
  status text not null default 'wanted' check (status in ('wanted','bought')),
  bought_at date,
  created_at timestamptz not null default now()
);
create index wishlist_items_family_created_idx on public.wishlist_items (family_id, created_at desc);
create index wishlist_items_member_idx on public.wishlist_items (member_id);
grant select, insert, update, delete on public.wishlist_items to authenticated;
grant all on public.wishlist_items to service_role;
alter table public.wishlist_items enable row level security;
create policy wl_read on public.wishlist_items for select to authenticated
  using (family_id = (select public.my_family_id()));
create policy wl_ins on public.wishlist_items for insert to authenticated
  with check (family_id = (select public.my_family_id()) and member_id = (select public.my_member_id()));
create policy wl_upd on public.wishlist_items for update to authenticated
  using (family_id = (select public.my_family_id()) and ((select public.is_parent()) or member_id = (select public.my_member_id())))
  with check (family_id = (select public.my_family_id()) and ((select public.is_parent()) or member_id = (select public.my_member_id())));
create policy wl_del on public.wishlist_items for delete to authenticated
  using (family_id = (select public.my_family_id()) and ((select public.is_parent()) or member_id = (select public.my_member_id())));
