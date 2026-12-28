-- AutoCare - Supabase schema
-- Ejecutar en Supabase SQL Editor. Seguro para ejecutar varias veces.

create extension if not exists "pgcrypto";

-- =========================
-- PROFILES
-- =========================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- Auto-crear perfil al registrarse
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture', '')
  )
  on conflict (id) do update set
    email = excluded.email,
    full_name = coalesce(nullif(excluded.full_name, ''), public.profiles.full_name),
    avatar_url = coalesce(nullif(excluded.avatar_url, ''), public.profiles.avatar_url),
    updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- =========================
-- VEHICLES
-- =========================
create table if not exists public.vehicles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  brand text not null,
  model text not null,
  year integer not null check (year >= 1900 and year <= 2100),
  version text,
  vehicle_type text not null default 'Automóvil',
  plate text,
  photo_url text,
  current_km numeric(12,1) not null default 0 check (current_km >= 0),
  registered_at date not null default current_date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists vehicles_user_id_idx on public.vehicles(user_id);

alter table public.vehicles enable row level security;

drop policy if exists "vehicles_select_own" on public.vehicles;
create policy "vehicles_select_own" on public.vehicles
  for select using (auth.uid() = user_id);
drop policy if exists "vehicles_insert_own" on public.vehicles;
create policy "vehicles_insert_own" on public.vehicles
  for insert with check (auth.uid() = user_id);
drop policy if exists "vehicles_update_own" on public.vehicles;
create policy "vehicles_update_own" on public.vehicles
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "vehicles_delete_own" on public.vehicles;
create policy "vehicles_delete_own" on public.vehicles
  for delete using (auth.uid() = user_id);

-- =========================
-- MAINTENANCE ITEMS (componentes configurados por vehículo)
-- =========================
create table if not exists public.maintenance_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  name text not null,
  category text,
  brand text,
  reference text,
  description text,
  notes text,
  -- último mantenimiento realizado (estado actual)
  last_service_date date,
  last_service_km numeric(12,1) check (last_service_km is null or last_service_km >= 0),
  -- próximo mantenimiento (independientes y opcionales)
  next_service_km numeric(12,1) check (next_service_km is null or next_service_km >= 0),
  next_service_date date,
  -- anticipación de alertas por componente
  alert_km_before numeric(12,1) not null default 1000 check (alert_km_before >= 0),
  alert_days_before integer not null default 15 check (alert_days_before >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists maintenance_items_vehicle_id_idx on public.maintenance_items(vehicle_id);
create index if not exists maintenance_items_user_id_idx on public.maintenance_items(user_id);

alter table public.maintenance_items enable row level security;

drop policy if exists "maintenance_items_select_own" on public.maintenance_items;
create policy "maintenance_items_select_own" on public.maintenance_items
  for select using (auth.uid() = user_id);
drop policy if exists "maintenance_items_insert_own" on public.maintenance_items;
create policy "maintenance_items_insert_own" on public.maintenance_items
  for insert with check (auth.uid() = user_id);
drop policy if exists "maintenance_items_update_own" on public.maintenance_items;
create policy "maintenance_items_update_own" on public.maintenance_items
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "maintenance_items_delete_own" on public.maintenance_items;
create policy "maintenance_items_delete_own" on public.maintenance_items
  for delete using (auth.uid() = user_id);

-- =========================
-- MAINTENANCE RECORDS (historial inmutable de intervenciones)
-- =========================
create table if not exists public.maintenance_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  maintenance_item_id uuid not null references public.maintenance_items(id) on delete cascade,
  service_date date not null,
  service_km numeric(12,1) not null check (service_km >= 0),
  brand text,
  reference text,
  cost numeric(12,2) check (cost is null or cost >= 0),
  notes text,
  -- snapshot del próximo cambio en el momento de la intervención
  next_service_km numeric(12,1),
  next_service_date date,
  created_at timestamptz not null default now()
);

create index if not exists maintenance_records_item_id_idx on public.maintenance_records(maintenance_item_id);
create index if not exists maintenance_records_vehicle_id_idx on public.maintenance_records(vehicle_id);
create index if not exists maintenance_records_user_id_idx on public.maintenance_records(user_id);

alter table public.maintenance_records enable row level security;

drop policy if exists "maintenance_records_select_own" on public.maintenance_records;
create policy "maintenance_records_select_own" on public.maintenance_records
  for select using (auth.uid() = user_id);
drop policy if exists "maintenance_records_insert_own" on public.maintenance_records;
create policy "maintenance_records_insert_own" on public.maintenance_records
  for insert with check (auth.uid() = user_id);
drop policy if exists "maintenance_records_update_own" on public.maintenance_records;
create policy "maintenance_records_update_own" on public.maintenance_records
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "maintenance_records_delete_own" on public.maintenance_records;
create policy "maintenance_records_delete_own" on public.maintenance_records
  for delete using (auth.uid() = user_id);

-- =========================
-- NOTIFICATION SETTINGS (por usuario; base para email/push futuros)
-- =========================
create table if not exists public.notification_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  email_enabled boolean not null default true,
  push_enabled boolean not null default false,
  default_alert_km_before numeric(12,1) not null default 1000 check (default_alert_km_before >= 0),
  default_alert_days_before integer not null default 15 check (default_alert_days_before >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.notification_settings enable row level security;

drop policy if exists "notification_settings_select_own" on public.notification_settings;
create policy "notification_settings_select_own" on public.notification_settings
  for select using (auth.uid() = user_id);
drop policy if exists "notification_settings_insert_own" on public.notification_settings;
create policy "notification_settings_insert_own" on public.notification_settings
  for insert with check (auth.uid() = user_id);
drop policy if exists "notification_settings_update_own" on public.notification_settings;
create policy "notification_settings_update_own" on public.notification_settings
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- =========================
-- REFUERZO DE PROPIEDAD (evita referenciar vehículos/componentes de otro usuario)
-- =========================
create or replace function public.enforce_maintenance_ownership()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  owner uuid;
begin
  if tg_table_name = 'maintenance_items' then
    select user_id into owner from public.vehicles where id = new.vehicle_id;
    if owner is null or owner <> new.user_id then
      raise exception 'El vehículo no pertenece al usuario actual';
    end if;
  elsif tg_table_name = 'maintenance_records' then
    select user_id into owner from public.vehicles where id = new.vehicle_id;
    if owner is null or owner <> new.user_id then
      raise exception 'El vehículo no pertenece al usuario actual';
    end if;
    select user_id into owner from public.maintenance_items where id = new.maintenance_item_id;
    if owner is null or owner <> new.user_id then
      raise exception 'El componente no pertenece al usuario actual';
    end if;
    if not exists (
      select 1 from public.maintenance_items
      where id = new.maintenance_item_id and vehicle_id = new.vehicle_id
    ) then
      raise exception 'El componente no pertenece al vehículo indicado';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_maintenance_items_ownership on public.maintenance_items;
create trigger enforce_maintenance_items_ownership
  before insert or update on public.maintenance_items
  for each row execute procedure public.enforce_maintenance_ownership();

drop trigger if exists enforce_maintenance_records_ownership on public.maintenance_records;
create trigger enforce_maintenance_records_ownership
  before insert or update on public.maintenance_records
  for each row execute procedure public.enforce_maintenance_ownership();

-- =========================
-- updated_at
-- =========================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at before update on public.profiles
  for each row execute procedure public.set_updated_at();

drop trigger if exists set_vehicles_updated_at on public.vehicles;
create trigger set_vehicles_updated_at before update on public.vehicles
  for each row execute procedure public.set_updated_at();

drop trigger if exists set_maintenance_items_updated_at on public.maintenance_items;
create trigger set_maintenance_items_updated_at before update on public.maintenance_items
  for each row execute procedure public.set_updated_at();

drop trigger if exists set_notification_settings_updated_at on public.notification_settings;
create trigger set_notification_settings_updated_at before update on public.notification_settings
  for each row execute procedure public.set_updated_at();

-- =========================
-- PERMISOS DE TABLAS (necesario para el rol authenticated)
-- =========================
-- En algunos proyectos los privilegios por defecto de Supabase no cubren
-- tablas creadas manualmente. Sin estos GRANT, Postgres devuelve
-- "permission denied for table vehicles" aunque las políticas RLS existan.
grant usage on schema public to authenticated, anon;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.vehicles to authenticated;
grant select, insert, update, delete on public.maintenance_items to authenticated;
grant select, insert, update, delete on public.maintenance_records to authenticated;
grant select, insert, update on public.notification_settings to authenticated;

-- =========================
-- STORAGE (fotos de vehículos)
-- =========================
insert into storage.buckets (id, name, public)
values ('vehicle-photos', 'vehicle-photos', true)
on conflict (id) do nothing;

drop policy if exists "vehicle_photos_public_read" on storage.objects;
create policy "vehicle_photos_public_read" on storage.objects
  for select using (bucket_id = 'vehicle-photos');

drop policy if exists "vehicle_photos_insert_own" on storage.objects;
create policy "vehicle_photos_insert_own" on storage.objects
  for insert with check (
    bucket_id = 'vehicle-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "vehicle_photos_update_own" on storage.objects;
create policy "vehicle_photos_update_own" on storage.objects
  for update using (
    bucket_id = 'vehicle-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "vehicle_photos_delete_own" on storage.objects;
create policy "vehicle_photos_delete_own" on storage.objects
  for delete using (
    bucket_id = 'vehicle-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
