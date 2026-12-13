create table if not exists public.admin_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admin_members where user_id = auth.uid());
$$;

create table if not exists public.clubs (
  id text primary key,
  name text not null unique,
  logo_url text,
  is_founder boolean not null default true,
  sort_order integer not null default 0
);

create table if not exists public.shooters (
  id text primary key,
  name text not null,
  club_id text not null references public.clubs(id),
  photo_url text,
  is_public boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.rounds (
  id integer primary key check (id between 1 and 6),
  season text not null default '2026./2027.',
  event_date date,
  location text,
  status text not null default 'Najava'
);

create table if not exists public.leagues (
  id text primary key,
  name text not null,
  full_name text not null,
  type text not null default 'Liga' check (type in ('Liga', 'Kup', 'Turnir')),
  season text not null,
  rounds integer not null check (rounds between 1 and 100),
  best_of integer not null check (best_of between 1 and 100 and best_of <= rounds),
  status text not null default 'Aktivna',
  format text not null default 'rsl',
  created_at timestamptz not null default now()
);

create table if not exists public.results (
  id bigint generated always as identity primary key,
  shooter_id text not null references public.shooters(id) on delete cascade,
  league_id text not null default 'rsl' references public.leagues(id),
  round_id integer not null,
  discipline text not null check (discipline in ('pistol', 'revolver')),
  precision smallint not null check (precision between 0 and 150),
  rapid smallint not null check (rapid between 0 and 150),
  total smallint generated always as (precision + rapid) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (shooter_id, league_id, round_id, discipline)
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null default 'Zapis s natjecanja',
  league_id text not null default 'rsl' references public.leagues(id),
  round_id integer,
  excerpt text not null,
  content text not null,
  image_path text,
  author_id uuid references auth.users(id),
  author_name text not null,
  published_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subtitle text,
  league_id text not null default 'rsl' references public.leagues(id),
  event_date date,
  event_time text,
  location text,
  discipline text,
  description text,
  status text not null default 'Nadolazeće',
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  channel text not null default 'klub',
  league_id text not null default 'rsl' references public.leagues(id),
  author_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null,
  league_id text not null default 'rsl' references public.leagues(id),
  file_path text not null,
  file_type text not null,
  size_label text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

insert into public.clubs (id, name, logo_url, is_founder, sort_order) values
  ('svarog', 'SK Svarog', 'assets/svarog.png', true, 1),
  ('gsk', 'GSK Rijeka', 'assets/gsk-rijeka.png', true, 2),
  ('protector', 'SK Protector', 'assets/protector.png', true, 3),
  ('rijeka', 'SK Rijeka', 'assets/sk-rijeka.png', true, 4),
  ('rjecina', 'SK Rječina', 'assets/rjecina.png', true, 5)
on conflict (id) do update set name = excluded.name, logo_url = excluded.logo_url, is_founder = true, sort_order = excluded.sort_order;

insert into public.rounds (id, event_date, status) values
  (1, '2026-12-12', 'Završeno'),
  (2, null, 'Najava'),
  (3, null, 'Najava'),
  (4, null, 'Najava'),
  (5, null, 'Najava'),
  (6, null, 'Najava')
on conflict (id) do nothing;

insert into public.leagues (id, name, full_name, type, season, rounds, best_of, status)
values ('rsl', 'RSL', 'Riječka streljačka liga', 'Liga', '2026./2027.', 6, 3, 'Aktivna')
on conflict (id) do nothing;

create index if not exists results_league_round_idx on public.results (league_id, round_id);
create index if not exists posts_league_published_idx on public.posts (league_id, published_at desc);
create index if not exists events_league_date_idx on public.events (league_id, event_date);
create index if not exists messages_league_created_idx on public.messages (league_id, created_at);
create index if not exists documents_league_created_idx on public.documents (league_id, created_at);

alter table public.admin_members enable row level security;
alter table public.clubs enable row level security;
alter table public.shooters enable row level security;
alter table public.rounds enable row level security;
alter table public.leagues enable row level security;
alter table public.results enable row level security;
alter table public.posts enable row level security;
alter table public.events enable row level security;
alter table public.messages enable row level security;
alter table public.documents enable row level security;

create policy "Klubovi su javno čitljivi" on public.clubs for select using (true);
create policy "Natjecatelji su javno čitljivi" on public.shooters for select using (true);
create policy "Kola su javno čitljiva" on public.rounds for select using (true);
create policy "Lige su javno čitljive" on public.leagues for select using (true);
create policy "Rezultati su javno čitljivi" on public.results for select using (true);
create policy "Objave su javno čitljive" on public.posts for select using (true);
create policy "Događaji su javno čitljivi" on public.events for select using (true);
create policy "Poruke su javno čitljive" on public.messages for select using (true);
create policy "Dokumenti su javno čitljivi" on public.documents for select using (true);

create policy "Administrator upravlja klubovima" on public.clubs for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Administrator upravlja natjecateljima" on public.shooters for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Administrator upravlja kolima" on public.rounds for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Administrator upravlja ligama" on public.leagues for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Administrator upravlja rezultatima" on public.results for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Administrator upravlja objavama" on public.posts for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Administrator upravlja događajima" on public.events for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Administrator upravlja dokumentima" on public.documents for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Administrator upravlja porukama" on public.messages for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Član šalje vlastite poruke" on public.messages for insert to authenticated with check (author_id = auth.uid());
create policy "Član čita administratore" on public.admin_members for select to authenticated using (user_id = auth.uid() or public.is_admin());

insert into storage.buckets (id, name, public) values
  ('post-images', 'post-images', true),
  ('profile-photos', 'profile-photos', true),
  ('documents', 'documents', true)
on conflict (id) do update set public = true;

create policy "Slike i dokumenti su javno čitljivi" on storage.objects for select using (bucket_id in ('post-images', 'profile-photos', 'documents'));
create policy "Administrator upravlja datotekama" on storage.objects for all to authenticated using (public.is_admin() and bucket_id in ('post-images', 'profile-photos', 'documents')) with check (public.is_admin() and bucket_id in ('post-images', 'profile-photos', 'documents'));

grant usage on schema public to anon, authenticated;
grant select on public.clubs, public.shooters, public.rounds, public.leagues, public.results, public.posts, public.events, public.messages, public.documents to anon, authenticated;
grant select on public.admin_members to authenticated;
grant insert, update, delete on public.clubs, public.shooters, public.rounds, public.leagues, public.results, public.posts, public.events, public.messages, public.documents to authenticated;
grant usage, select on all sequences in schema public to authenticated;
