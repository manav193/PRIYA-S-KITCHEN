-- =====================================================================
--  Priya's Kitchen — Phase 3 Database Migration
--  In-Restaurant Dine-In POS, Table Floor Management, Multi-Batch KOT
--  Tracking, and Split-Payment Thermal Billing.
--  Idempotent: safe to run on existing Phase 1 / Phase 2 databases.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Extend `restaurant_tables` with `occupied_since` & POS floor zones
-- ---------------------------------------------------------------------
alter table public.restaurant_tables
  add column if not exists occupied_since timestamptz;

alter table public.restaurant_tables
  drop constraint if exists restaurant_tables_zone_check;

update public.restaurant_tables
set zone = 'Main Dining'
where zone not in ('Main Dining', 'AC Family Lounge', 'Express Counter');

alter table public.restaurant_tables
  add constraint restaurant_tables_zone_check
  check (zone in ('Main Dining', 'AC Family Lounge', 'Express Counter'));

-- ---------------------------------------------------------------------
-- 2. Extend `orders` for multi-batch KOTs & Split Payment settlement
-- ---------------------------------------------------------------------
alter table public.orders
  add column if not exists payment_breakdown jsonb,
  add column if not exists kot_count int not null default 1 check (kot_count >= 1);

alter table public.orders
  drop constraint if exists orders_payment_method_check;

alter table public.orders
  add constraint orders_payment_method_check
  check (payment_method in ('cash', 'upi', 'card', 'split', 'razorpay'));

-- Allow historical settled dine-in bills to retain `table_id = null` if an
-- unoccupied table is later removed via `ON DELETE SET NULL`.
alter table public.orders
  drop constraint if exists dine_in_requires_table;

alter table public.orders
  add constraint dine_in_requires_table
  check (
    order_type <> 'dine_in'
    or order_status in ('completed', 'cancelled')
    or table_id is not null
  );

-- ---------------------------------------------------------------------
-- 3. Seed Official 8 Priya's Kitchen Floor Tables
--    (Tables 1–6 in Main Dining, Family AC 1–2 in AC Family Lounge)
-- ---------------------------------------------------------------------
delete from public.restaurant_tables
where status = 'available'
  and current_order_id is null
  and table_name in ('T1','T2','T3','T4','T5','T6','R1','R2','R3','R4','PL1','PL2');

insert into public.restaurant_tables (id, table_name, capacity, zone, status)
values
  ('f6000000-0000-4000-8000-000000000001', 'Table 1',     2, 'Main Dining',      'available'),
  ('f6000000-0000-4000-8000-000000000002', 'Table 2',     2, 'Main Dining',      'available'),
  ('f6000000-0000-4000-8000-000000000003', 'Table 3',     4, 'Main Dining',      'available'),
  ('f6000000-0000-4000-8000-000000000004', 'Table 4',     4, 'Main Dining',      'available'),
  ('f6000000-0000-4000-8000-000000000005', 'Table 5',     4, 'Main Dining',      'available'),
  ('f6000000-0000-4000-8000-000000000006', 'Table 6',     6, 'Main Dining',      'available'),
  ('f6000000-0000-4000-8000-000000000007', 'Family AC 1', 6, 'AC Family Lounge', 'available'),
  ('f6000000-0000-4000-8000-000000000008', 'Family AC 2', 8, 'AC Family Lounge', 'available')
on conflict (table_name) do update set
  capacity = excluded.capacity,
  zone     = excluded.zone;
