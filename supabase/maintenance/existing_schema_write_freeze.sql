-- Temporary write freeze for the current production schema.
-- Does not add columns, tables, or youth-safety migrations.
-- Blocks INSERT, UPDATE, DELETE, and TRUNCATE for every role except a
-- superuser that explicitly disables triggers.
-- Skips only tables the applying role cannot attach triggers to.
-- Recreates triggers when the applying role can drop them. If a trigger
-- already exists and cannot be dropped, it is left in place.
-- Reverse with existing_schema_write_freeze_reverse.sql.

create or replace function public.halo_block_writes_during_maintenance()
returns trigger
language plpgsql
as $$
begin
  raise exception 'Halo maintenance: writes are paused'
    using errcode = '57014';
end;
$$;

revoke all on function public.halo_block_writes_during_maintenance() from public;

do $$
declare
  rec record;
  write_exists boolean;
  truncate_exists boolean;
begin
  for rec in
    select n.nspname as schema_name, c.relname as table_name, c.oid as table_oid
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where c.relkind in ('r', 'p')
      and n.nspname in ('public', 'storage', 'auth')
      and has_table_privilege(current_user, c.oid, 'TRIGGER')
  loop
    select exists(
      select 1 from pg_trigger
      where tgrelid = rec.table_oid
        and tgname = 'halo_maintenance_block_write'
        and not tgisinternal
    ) into write_exists;
    select exists(
      select 1 from pg_trigger
      where tgrelid = rec.table_oid
        and tgname = 'halo_maintenance_block_truncate'
        and not tgisinternal
    ) into truncate_exists;

    if write_exists then
      begin
        execute format(
          'drop trigger halo_maintenance_block_write on %I.%I',
          rec.schema_name,
          rec.table_name
        );
        write_exists := false;
      exception
        when insufficient_privilege then
          null;
      end;
    end if;

    if not write_exists then
      execute format(
        'create trigger halo_maintenance_block_write
           before insert or update or delete
           on %I.%I
           for each row
           execute function public.halo_block_writes_during_maintenance()',
        rec.schema_name,
        rec.table_name
      );
    end if;

    if truncate_exists then
      begin
        execute format(
          'drop trigger halo_maintenance_block_truncate on %I.%I',
          rec.schema_name,
          rec.table_name
        );
        truncate_exists := false;
      exception
        when insufficient_privilege then
          null;
      end;
    end if;

    if not truncate_exists then
      execute format(
        'create trigger halo_maintenance_block_truncate
           before truncate
           on %I.%I
           for each statement
           execute function public.halo_block_writes_during_maintenance()',
        rec.schema_name,
        rec.table_name
      );
    end if;
  end loop;
end $$;
