-- Reverse the temporary write freeze. Does not drop product data.
-- Some auth/storage tables allow trigger creation but not trigger removal
-- for the production postgres role. Those leftover triggers are neutralized
-- first by replacing the freeze function with a no-op, then droppable
-- triggers are removed. Remaining no-op triggers are not a write bypass
-- and do not block normal operation.

create or replace function public.halo_block_writes_during_maintenance()
returns trigger
language plpgsql
as $$
begin
  if tg_level = 'STATEMENT' then
    return null;
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

do $$
declare
  rec record;
begin
  for rec in
    select n.nspname as schema_name, c.relname as table_name
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where c.relkind in ('r', 'p')
      and n.nspname in ('public', 'storage', 'auth')
  loop
    begin
      execute format(
        'drop trigger if exists halo_maintenance_block_write on %I.%I',
        rec.schema_name,
        rec.table_name
      );
    exception
      when insufficient_privilege then
        null;
    end;
    begin
      execute format(
        'drop trigger if exists halo_maintenance_block_truncate on %I.%I',
        rec.schema_name,
        rec.table_name
      );
    exception
      when insufficient_privilege then
        null;
    end;
  end loop;
end $$;

do $$
begin
  if not exists (
    select 1
    from pg_trigger
    where tgname like 'halo_maintenance_block_%'
      and not tgisinternal
  ) then
    drop function if exists public.halo_block_writes_during_maintenance();
  end if;
end $$;
