create or replace function public.guard_member_role() returns trigger language plpgsql set search_path=public as $$
begin
  if new.role is distinct from old.role and current_setting('rumahqu.head_transfer', true) is distinct from 'on' then
    raise exception 'Peran anggota tidak dapat diubah';
  end if;
  if new.is_head and new.role <> 'parent' then
    raise exception 'Kepala keluarga harus orang tua';
  end if;
  if new.is_head is distinct from old.is_head and current_setting('rumahqu.head_transfer', true) is distinct from 'on' then
    raise exception 'Gunakan pengalihan kepala keluarga';
  end if;
  return new;
end $$;
drop trigger if exists guard_member_role on public.family_members;
create trigger guard_member_role before update on public.family_members for each row execute function public.guard_member_role();

create or replace function public.transfer_family_head(_member uuid) returns void language plpgsql security definer set search_path=public as $$
declare fid uuid := public.my_family_id();
begin
  if not public.is_parent() then raise exception 'Hanya orang tua'; end if;
  if not exists(select 1 from family_members where id=_member and family_id=fid and role='parent') then
    raise exception 'Kepala keluarga hanya bisa dialihkan ke orang tua';
  end if;
  perform set_config('rumahqu.head_transfer','on',true);
  update family_members set is_head=false where family_id=fid and is_head and id<>_member;
  update family_members set is_head=true where id=_member;
  perform set_config('rumahqu.head_transfer','off',true);
end $$;
revoke execute on function public.transfer_family_head(uuid) from public, anon;
grant execute on function public.transfer_family_head(uuid) to authenticated;

drop policy w_write on public.wallets;
create policy w_write on public.wallets for all to authenticated
 using (family_id = public.my_family_id() and public.is_parent())
 with check (family_id = public.my_family_id() and public.is_parent() and (owner_member_id is null or owner_member_id in (select id from public.family_members where family_id = public.my_family_id())));