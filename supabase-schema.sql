-- TWOSLAVE: схема для публикации без регистрации и входа.
-- ВАЖНО: публичная публикация допускает спам и злоупотребления.
-- Для реального запуска добавьте CAPTCHA/Turnstile и серверную модерацию.

create extension if not exists pgcrypto;

create table if not exists public.ads (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('mistress','submissive','other')),
  city text not null check (char_length(city) between 2 and 80),
  title text not null check (char_length(title) between 5 and 90),
  body text not null check (char_length(body) between 20 and 4000),
  telegram text,
  email text,
  image_url text,
  status text not null default 'active' check (status in ('active','hidden','removed')),
  created_at timestamptz not null default now()
);

create index if not exists ads_active_created_idx on public.ads(status, created_at desc);
create index if not exists ads_city_idx on public.ads(city);
create index if not exists ads_category_idx on public.ads(category);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  ad_id uuid not null references public.ads(id) on delete cascade,
  reason text not null check (reason in ('spam','underage','nonconsensual','other')),
  details text check (details is null or char_length(details) <= 1000),
  created_at timestamptz not null default now()
);

alter table public.ads enable row level security;
alter table public.reports enable row level security;

drop policy if exists "Public can read active ads" on public.ads;
create policy "Public can read active ads"
on public.ads for select to anon, authenticated
using (status = 'active');

drop policy if exists "Anyone can submit an ad" on public.ads;
create policy "Anyone can submit an ad"
on public.ads for insert to anon, authenticated
with check (
  status = 'active'
  and category in ('mistress','submissive','other')
  and char_length(title) between 5 and 90
  and char_length(body) between 20 and 4000
);

-- Не разрешаем анонимным посетителям редактировать или удалять объявления.
-- Удаление/скрытие выполняет администратор через Supabase Dashboard.

drop policy if exists "Anyone can submit reports" on public.reports;
create policy "Anyone can submit reports"
on public.reports for insert to anon, authenticated
with check (true);

-- Фотографии: публичное чтение и загрузка без входа.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('ad-images','ad-images',true,4194304,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=true,file_size_limit=4194304,allowed_mime_types=array['image/jpeg','image/png','image/webp'];

drop policy if exists "Public can view ad images" on storage.objects;
create policy "Public can view ad images"
on storage.objects for select
using (bucket_id='ad-images');

drop policy if exists "Anyone can upload ad images" on storage.objects;
create policy "Anyone can upload ad images"
on storage.objects for insert to anon, authenticated
with check (bucket_id='ad-images');