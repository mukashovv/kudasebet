-- Куда Себет: продавцы и их товары для кабинета /admin.
-- Выполните этот файл в Supabase → SQL Editor (или через supabase db push).

create table if not exists public.sellers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  shop_name text not null check (char_length(trim(shop_name)) between 2 and 80),
  city text not null check (char_length(trim(city)) between 2 and 60),
  phone text not null check (char_length(trim(phone)) between 5 and 30),
  contact_name text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'blocked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.seller_products (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.sellers (id) on delete cascade,
  shop_name text not null default '',
  cities text not null default '',
  category text not null check (char_length(trim(category)) between 1 and 60),
  name text not null check (char_length(trim(name)) between 1 and 120),
  price integer not null check (price >= 0 and price <= 10000000),
  description text not null default '' check (char_length(description) <= 1500),
  composition text not null default '' check (char_length(composition) <= 1500),
  photos text[] not null default '{}' check (cardinality(photos) <= 6),
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists seller_products_seller_idx on public.seller_products (seller_id);

alter table public.sellers enable row level security;
alter table public.seller_products enable row level security;

revoke all on table public.sellers from anon, authenticated;
revoke all on table public.seller_products from anon, authenticated;
grant select, insert, update on table public.sellers to authenticated;
grant select on table public.seller_products to anon, authenticated;
grant insert, update, delete on table public.seller_products to authenticated;

drop policy if exists "seller reads own" on public.sellers;
create policy "seller reads own" on public.sellers for select to authenticated using ((select auth.uid()) = owner_id);
drop policy if exists "seller registers" on public.sellers;
create policy "seller registers" on public.sellers for insert to authenticated
  with check ((select auth.uid()) = owner_id and status = 'pending');
drop policy if exists "seller edits own" on public.sellers;
create policy "seller edits own" on public.sellers for update to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

-- Статус меняет только владелец проекта (из SQL Editor), продавец — нет.
create or replace function public.sellers_lock_status()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if (select auth.uid()) is not null then new.status := 'pending'; end if;
  elsif (select auth.uid()) is not null then
    new.status := old.status; new.owner_id := old.owner_id;
  end if;
  return new;
end; $$;
drop trigger if exists sellers_lock_status on public.sellers;
create trigger sellers_lock_status before insert or update on public.sellers
  for each row execute function public.sellers_lock_status();
drop trigger if exists sellers_touch on public.sellers;
create trigger sellers_touch before update on public.sellers
  for each row execute function public.touch_updated_at();

-- Подставляем название магазина и город из карточки продавца.
create or replace function public.seller_products_fill()
returns trigger language plpgsql set search_path = '' as $$
declare s public.sellers;
begin
  select * into s from public.sellers where id = new.seller_id;
  new.shop_name := s.shop_name; new.cities := s.city;
  return new;
end; $$;
drop trigger if exists seller_products_fill on public.seller_products;
create trigger seller_products_fill before insert or update on public.seller_products
  for each row execute function public.seller_products_fill();
drop trigger if exists seller_products_touch on public.seller_products;
create trigger seller_products_touch before update on public.seller_products
  for each row execute function public.touch_updated_at();

drop policy if exists "public reads published products" on public.seller_products;
create policy "public reads published products" on public.seller_products for select to anon, authenticated
  using (published and exists (select 1 from public.sellers s where s.id = seller_id and s.status = 'approved'));
drop policy if exists "seller reads own products" on public.seller_products;
create policy "seller reads own products" on public.seller_products for select to authenticated
  using (exists (select 1 from public.sellers s where s.id = seller_id and s.owner_id = (select auth.uid())));
drop policy if exists "approved seller adds products" on public.seller_products;
create policy "approved seller adds products" on public.seller_products for insert to authenticated
  with check (exists (select 1 from public.sellers s where s.id = seller_id and s.owner_id = (select auth.uid()) and s.status = 'approved'));
drop policy if exists "seller edits own products" on public.seller_products;
create policy "seller edits own products" on public.seller_products for update to authenticated
  using (exists (select 1 from public.sellers s where s.id = seller_id and s.owner_id = (select auth.uid()) and s.status = 'approved'))
  with check (exists (select 1 from public.sellers s where s.id = seller_id and s.owner_id = (select auth.uid()) and s.status = 'approved'));
drop policy if exists "seller deletes own products" on public.seller_products;
create policy "seller deletes own products" on public.seller_products for delete to authenticated
  using (exists (select 1 from public.sellers s where s.id = seller_id and s.owner_id = (select auth.uid())));

-- Хранилище фотографий: чтение всем, запись только в свою папку <user id>/…
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-photos', 'product-photos', true, 1048576, array['image/webp', 'image/jpeg'])
on conflict (id) do update set public = true, file_size_limit = 1048576, allowed_mime_types = array['image/webp', 'image/jpeg'];

drop policy if exists "seller uploads own photos" on storage.objects;
create policy "seller uploads own photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-photos' and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (select 1 from public.sellers s where s.owner_id = (select auth.uid()) and s.status = 'approved'));
drop policy if exists "seller deletes own photos" on storage.objects;
create policy "seller deletes own photos" on storage.objects for delete to authenticated
  using (bucket_id = 'product-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
