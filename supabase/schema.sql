-- =====================================================================
--  Priya's Kitchen — Unified Supabase Schema (Phase 1 + Phase 2)
--  For fresh projects: run schema.sql, then seed.sql.
--  For existing Phase 1 projects: run phase2_updates.sql, then seed.sql.
-- =====================================================================

create extension if not exists "pgcrypto";

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 1. settings (single-row configuration)
-- ---------------------------------------------------------------------
create table if not exists public.settings (
  id                      int primary key default 1 check (id = 1),
  restaurant_name         text          not null,
  tagline                 text          not null default '',
  address                 text          not null,
  phone                   text          not null,
  email                   text          not null,
  lat                     float         not null,
  lng                     float         not null,
  opening_time            time          not null default '12:00',
  closing_time            time          not null default '23:59',
  lunch_open              time          not null default '12:00',
  lunch_close             time          not null default '16:00',
  dinner_open             time          not null default '19:00',
  dinner_close            time          not null default '23:59',
  order_cutoff_mins       int           not null default 30 check (order_cutoff_mins between 0 and 240),
  is_online_open          boolean       not null default true,
  free_delivery_above     numeric(10,2) not null default 499 check (free_delivery_above >= 0),
  max_delivery_radius_km  float         not null default 8.0 check (max_delivery_radius_km > 0),
  delivery_slabs          jsonb         not null default '[
    {"min_km":0,"max_km":3,"fee":0,"min_order":299},
    {"min_km":3,"max_km":6,"fee":40,"min_order":199},
    {"min_km":6,"max_km":8,"fee":60,"min_order":199}
  ]'::jsonb,
  gst_percent             float         not null default 5.0 check (gst_percent >= 0),
  packaging_fee           float         not null default 20.0 check (packaging_fee >= 0),
  gstin                   text          not null default '',
  fssai_no                text          not null default '',
  instagram_url           text          not null default 'https://instagram.com/priyaskitchen_one',
  google_review_url       text          not null default '',
  google_maps_embed_url   text          not null default '',
  constraint delivery_slabs_is_array check (jsonb_typeof(delivery_slabs) = 'array')
);

-- ---------------------------------------------------------------------
-- 2. menu_items (supports Single / Full / Family variants JSONB)
-- ---------------------------------------------------------------------
create table if not exists public.menu_items (
  id             uuid primary key default gen_random_uuid(),
  name           text          not null,
  description    text          not null default '',
  price          numeric(10,2) not null check (price >= 0),
  variants       jsonb         not null default '[]'::jsonb check (jsonb_typeof(variants) = 'array'),
  category       text          not null check (category in (
                   'Starters','Special Starters','Biryanis','Pulaos',
                   'Veg Curries','Non-Veg Curries','Fried Rice','Noodles',
                   'Rice Items','Rotis')),
  is_veg         boolean       not null default true,
  is_bestseller  boolean       not null default false,
  spice_level    text          not null default 'medium' check (spice_level in ('mild','medium','spicy')),
  image_url      text          not null default '',
  is_available   boolean       not null default true,
  created_at     timestamptz   not null default now()
);

create index if not exists menu_items_category_idx on public.menu_items (category);
create index if not exists menu_items_bestseller_idx on public.menu_items (is_bestseller) where is_bestseller;

-- ---------------------------------------------------------------------
-- 3. coupons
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

-- ---------------------------------------------------------------------
-- 4. restaurant_tables
-- ---------------------------------------------------------------------
create table if not exists public.restaurant_tables (
  id                uuid primary key default gen_random_uuid(),
  table_name        text not null unique,
  capacity          int  not null check (capacity > 0),
  zone              text not null default 'Main Dining'
                      check (zone in ('Main Dining','AC Family Lounge','Express Counter')),
  status            text not null default 'available' check (status in ('available','occupied','billed')),
  current_order_id  uuid,
  occupied_since    timestamptz,
  created_at        timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 5. orders (unified: dine-in POS + online delivery + takeaway)
-- ---------------------------------------------------------------------
create sequence if not exists public.order_number_seq start 1001;

create or replace function public.generate_order_number()
returns text
language sql
as $$
  select 'PK' || to_char(now() at time zone 'Asia/Kolkata', 'YYMMDD') || '-' ||
         lpad(nextval('public.order_number_seq')::text, 4, '0');
$$;

create table if not exists public.orders (
  id                   uuid primary key default gen_random_uuid(),
  order_number         text not null unique default public.generate_order_number(),
  order_type           text not null check (order_type in ('dine_in','online_delivery','takeaway')),
  table_id             uuid references public.restaurant_tables (id) on delete set null,
  customer_name        text not null default '',
  customer_phone       text not null default '',
  delivery_address     text,
  delivery_lat         float,
  delivery_lng         float,
  delivery_maps_url    text,
  delivery_landmark    text,
  distance_km          float,
  items                jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array'),
  subtotal             numeric(10,2) not null default 0 check (subtotal >= 0),
  cgst                 numeric(10,2) not null default 0 check (cgst >= 0),
  sgst                 numeric(10,2) not null default 0 check (sgst >= 0),
  delivery_fee         numeric(10,2) not null default 0 check (delivery_fee >= 0),
  packaging_fee        numeric(10,2) not null default 0 check (packaging_fee >= 0),
  discount             numeric(10,2) not null default 0 check (discount >= 0),
  grand_total          numeric(10,2) not null default 0 check (grand_total >= 0),
  payment_status       text not null default 'pending' check (payment_status in ('pending','paid')),
  payment_method       text not null default 'cash'
                         check (payment_method in ('cash','upi','card','split','razorpay')),
  payment_breakdown    jsonb,
  kot_count            int  not null default 1 check (kot_count >= 1),
  razorpay_order_id    text,
  razorpay_payment_id  text,
  order_status         text not null default 'running'
                         check (order_status in ('running','preparing','out_for_delivery','completed','cancelled')),
  rapido_tracking_url  text,
  rider_phone          text,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  constraint dine_in_requires_table check (
    order_type <> 'dine_in'
    or order_status in ('completed','cancelled')
    or table_id is not null
  ),
  constraint delivery_requires_address check (order_type <> 'online_delivery' or delivery_address is not null)
);

create index if not exists orders_created_at_idx   on public.orders (created_at desc);
create index if not exists orders_status_idx       on public.orders (order_status);
create index if not exists orders_type_idx         on public.orders (order_type);
create index if not exists orders_table_idx        on public.orders (table_id) where table_id is not null;
create unique index if not exists orders_razorpay_order_idx
  on public.orders (razorpay_order_id) where razorpay_order_id is not null;

drop trigger if exists orders_set_updated_at on public.orders;
create trigger orders_set_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'restaurant_tables_current_order_fk'
  ) then
    alter table public.restaurant_tables
      add constraint restaurant_tables_current_order_fk
      foreign key (current_order_id) references public.orders (id) on delete set null;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 6. reservations
-- ---------------------------------------------------------------------
create table if not exists public.reservations (
  id                uuid primary key default gen_random_uuid(),
  customer_name     text not null check (char_length(customer_name) between 2 and 80),
  phone             text not null check (char_length(phone) between 10 and 16),
  email             text,
  reservation_date  date not null,
  time_slot         text not null,
  guests            int  not null check (guests between 1 and 20),
  seating_zone      text not null default 'Main Dining'
                      check (seating_zone in ('Main Dining','Rooftop','Private Lounge')),
  special_requests  text check (special_requests is null or char_length(special_requests) <= 500),
  status            text not null default 'pending' check (status in ('pending','confirmed','cancelled')),
  created_at        timestamptz not null default now()
);

create index if not exists reservations_date_idx on public.reservations (reservation_date, time_slot);

-- ---------------------------------------------------------------------
-- 7. gallery
-- ---------------------------------------------------------------------
create table if not exists public.gallery (
  id          uuid primary key default gen_random_uuid(),
  image_url   text not null,
  category    text not null check (category in ('ambiance','food','events')),
  caption     text not null default '',
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 8. reviews
-- ---------------------------------------------------------------------
create table if not exists public.reviews (
  id             uuid primary key default gen_random_uuid(),
  customer_name  text not null check (char_length(customer_name) between 2 and 60),
  rating         int  not null check (rating between 1 and 5),
  comment        text not null check (char_length(comment) between 10 and 1000),
  is_approved    boolean not null default false,
  created_at     timestamptz not null default now()
);

create index if not exists reviews_approved_idx on public.reviews (is_approved, created_at desc);

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table public.settings          enable row level security;
alter table public.menu_items        enable row level security;
alter table public.coupons           enable row level security;
alter table public.restaurant_tables enable row level security;
alter table public.orders            enable row level security;
alter table public.reservations      enable row level security;
alter table public.gallery           enable row level security;
alter table public.reviews           enable row level security;

drop policy if exists "Public can read settings" on public.settings;
create policy "Public can read settings"
  on public.settings for select to anon, authenticated using (true);

drop policy if exists "Public can read menu" on public.menu_items;
create policy "Public can read menu"
  on public.menu_items for select to anon, authenticated using (true);

drop policy if exists "Public can read active coupons" on public.coupons;
create policy "Public can read active coupons"
  on public.coupons for select to anon, authenticated using (is_active = true);

drop policy if exists "Public can read gallery" on public.gallery;
create policy "Public can read gallery"
  on public.gallery for select to anon, authenticated using (true);

drop policy if exists "Public can read approved reviews" on public.reviews;
create policy "Public can read approved reviews"
  on public.reviews for select to anon, authenticated using (is_approved = true);

drop policy if exists "Public can submit reviews for moderation" on public.reviews;
create policy "Public can submit reviews for moderation"
  on public.reviews for insert to anon, authenticated
  with check (is_approved = false);

drop policy if exists "Public can request reservations" on public.reservations;
create policy "Public can request reservations"
  on public.reservations for insert to anon, authenticated
  with check (status = 'pending' and reservation_date >= (now() at time zone 'Asia/Kolkata')::date);

-- Authenticated staff / admin management policies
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

-- =====================================================================
-- Realtime
-- =====================================================================
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.orders;
    exception when duplicate_object then null;
    end;
    begin
      alter publication supabase_realtime add table public.restaurant_tables;
    exception when duplicate_object then null;
    end;
  end if;
end $$;
