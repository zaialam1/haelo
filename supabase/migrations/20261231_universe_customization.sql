-- Expand Universe customization slots and add the new Stardust catalog rows.
-- Existing purchases, balances, and placements stay in place.

do $$
declare
  constraint_name text;
begin
  for constraint_name in
    select con.conname
    from pg_constraint con
    where con.conrelid = 'public.universe_slot_assignments'::regclass
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ilike '%slot_key%'
  loop
    execute format(
      'alter table public.universe_slot_assignments drop constraint %I',
      constraint_name
    );
  end loop;
end $$;

alter table public.universe_slot_assignments
  add constraint universe_slot_assignments_slot_key_check
  check (
    slot_key in (
      'creature',
      'ground',
      'moon',
      'ring',
      'sky',
      'outer_comet',
      'nebula_haze',
      'space_north',
      'space_west',
      'space_east',
      'space_south'
    )
  );

insert into public.cosmetics_catalog (cosmetic_key, price) values
  ('golden_comet', 22),
  ('lavender_comet', 22),
  ('iridescent_comet', 32),
  ('meteor_shower', 27),
  ('northern_lights', 30),
  ('rose_nebula', 24),
  ('violet_nebula', 24),
  ('spiral_galaxy', 34),
  ('dust_cloud', 16),
  ('star_cluster', 18),
  ('cosmic_butterfly', 26),
  ('floating_crystal', 20),
  ('shooting_trail', 19),
  ('asteroid_cluster', 17),
  ('celestial_lantern', 21),
  ('star_cat', 23),
  ('moss_turtle', 19),
  ('paper_crane', 16),
  ('petal_ring', 27),
  ('ice_ring', 18),
  ('blossom_moon', 22),
  ('lantern_moon', 26),
  ('moonflower', 14),
  ('observatory', 29),
  ('crystal_cottage', 25)
on conflict (cosmetic_key) do update
set
  price = excluded.price,
  active = true;
