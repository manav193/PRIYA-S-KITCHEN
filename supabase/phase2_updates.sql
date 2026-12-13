-- =====================================================================
--  Priya's Kitchen — Phase 2 Database Migration
--  Adds split-shift timings, free-delivery threshold, Instagram/Maps URLs,
--  multi-portion `variants` JSONB on `menu_items`, `coupons` table + RLS,
--  and authenticated admin management policies.
--  Idempotent: safe to run on an existing Phase 1 database.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Extend `settings` for split shifts, free delivery & social/maps
-- ---------------------------------------------------------------------
alter table public.settings
  add column if not exists free_delivery_above   numeric(10,2) not null default 499 check (free_delivery_above >= 0),
  add column if not exists lunch_open            time          not null default '12:00',
  add column if not exists lunch_close           time          not null default '16:00',
  add column if not exists dinner_open           time          not null default '19:00',
  add column if not exists dinner_close          time          not null default '23:59',
  add column if not exists instagram_url         text          not null default 'https://instagram.com/priyaskitchen_one',
  add column if not exists google_maps_embed_url text          not null default 'https://maps.google.com/maps?q=17.3688,78.5247&z=15&output=embed';

-- ---------------------------------------------------------------------
-- 2. Extend `menu_items` with multi-portion `variants` JSONB & categories
-- ---------------------------------------------------------------------
alter table public.menu_items
  add column if not exists variants jsonb not null default '[]'::jsonb
    check (jsonb_typeof(variants) = 'array');

alter table public.menu_items
  drop constraint if exists menu_items_category_check;

alter table public.menu_items
  add constraint menu_items_category_check check (
    category in (
      'Starters',
      'Special Starters',
      'Biryanis',
      'Pulaos',
      'Veg Curries',
      'Non-Veg Curries',
      'Fried Rice',
      'Noodles',
      'Rice Items',
      'Rotis'
    )
  );

-- ---------------------------------------------------------------------
-- 3. Create `coupons` table
-- ---------------------------------------------------------------------
create table if not exists public.coupons (
  id                uuid primary key default gen_random_uuid(),
  code              text          not null unique check (char_length(trim(code)) between 3 and 24),
  description       text          not null default '',
  discount_type     text          not null check (discount_type in ('percentage', 'flat')),
  discount_value    numeric(10,2) not null check (discount_value > 0),
  max_discount      numeric(10,2) check (max_discount is null or max_discount > 0),
  min_order_amount  numeric(10,2) not null default 0 check (min_order_amount >= 0),
  valid_until       timestamptz,
  usage_limit       int           check (usage_limit is null or usage_limit > 0),
  used_count        int           not null default 0 check (used_count >= 0),
  show_in_cart      boolean       not null default true,
  is_active         boolean       not null default true,
  created_at        timestamptz   not null default now(),
  constraint percentage_cap check (discount_type <> 'percentage' or discount_value <= 100)
);

create index if not exists coupons_active_idx on public.coupons (is_active, show_in_cart);

alter table public.coupons enable row level security;

drop policy if exists "Public can read active coupons" on public.coupons;
create policy "Public can read active coupons"
  on public.coupons for select to anon, authenticated
  using (is_active = true);

-- ---------------------------------------------------------------------
-- 4. Authenticated Admin RLS Policies (Full CRUD for signed-in staff)
-- ---------------------------------------------------------------------
drop policy if exists "Admin full access settings" on public.settings;
create policy "Admin full access settings"
  on public.settings for all to authenticated using (true) with check (true);

drop policy if exists "Admin full access menu_items" on public.menu_items;
create policy "Admin full access menu_items"
  on public.menu_items for all to authenticated using (true) with check (true);

drop policy if exists "Admin full access coupons" on public.coupons;
create policy "Admin full access coupons"
  on public.coupons for all to authenticated using (true) with check (true);

drop policy if exists "Admin full access reservations" on public.reservations;
create policy "Admin full access reservations"
  on public.reservations for all to authenticated using (true) with check (true);

drop policy if exists "Admin full access gallery" on public.gallery;
create policy "Admin full access gallery"
  on public.gallery for all to authenticated using (true) with check (true);

drop policy if exists "Admin full access reviews" on public.reviews;
create policy "Admin full access reviews"
  on public.reviews for all to authenticated using (true) with check (true);

drop policy if exists "Admin full access orders" on public.orders;
create policy "Admin full access orders"
  on public.orders for all to authenticated using (true) with check (true);

drop policy if exists "Admin full access restaurant_tables" on public.restaurant_tables;
create policy "Admin full access restaurant_tables"
  on public.restaurant_tables for all to authenticated using (true) with check (true);

-- ---------------------------------------------------------------------
-- 5. Seed Official Priya's Kitchen Coupons (`PRIYA15` & `FAMILY100`)
-- ---------------------------------------------------------------------
insert into public.coupons (
  id, code, description, discount_type, discount_value, max_discount,
  min_order_amount, valid_until, usage_limit, used_count, show_in_cart, is_active
)
values
  (
    'd4000000-0000-4000-8000-000000000001',
    'PRIYA15',
    '15% off up to ₹120 on orders above ₹399',
    'percentage',
    15,
    120,
    399,
    null,
    null,
    18,
    true,
    true
  ),
  (
    'd4000000-0000-4000-8000-000000000002',
    'FAMILY100',
    'Flat ₹100 off on Family Packs & orders above ₹699',
    'flat',
    100,
    null,
    699,
    null,
    null,
    11,
    true,
    true
  )
on conflict (code) do update set
  description      = excluded.description,
  discount_type    = excluded.discount_type,
  discount_value   = excluded.discount_value,
  max_discount     = excluded.max_discount,
  min_order_amount = excluded.min_order_amount,
  show_in_cart     = excluded.show_in_cart,
  is_active        = excluded.is_active;
