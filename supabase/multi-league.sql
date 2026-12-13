create table if not exists public.leagues (
  id text primary key,
  name text not null,
  full_name text not null,
  type text not null default 'Liga' check (type in ('Liga', 'Kup', 'Turnir')),
  season text not null,
  rounds integer not null check (rounds between 1 and 100),
  best_of integer not null check (best_of between 1 and 100 and best_of <= rounds),
  status text not null default 'Aktivna',
  created_at timestamptz not null default now()
);

insert into public.leagues (id, name, full_name, type, season, rounds, best_of, status)
values ('rsl', 'RSL', 'Riječka streljačka liga', 'Liga', '2026./2027.', 6, 3, 'Aktivna')
on conflict (id) do nothing;

alter table public.results add column if not exists league_id text not null default 'rsl' references public.leagues(id);
alter table public.posts add column if not exists league_id text not null default 'rsl' references public.leagues(id);
alter table public.events add column if not exists league_id text not null default 'rsl' references public.leagues(id);
alter table public.messages add column if not exists league_id text not null default 'rsl' references public.leagues(id);
alter table public.documents add column if not exists league_id text not null default 'rsl' references public.leagues(id);

alter table public.results drop constraint if exists results_shooter_id_round_id_discipline_key;
alter table public.results drop constraint if exists results_round_id_fkey;
alter table public.posts drop constraint if exists posts_round_id_fkey;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'results_shooter_league_round_discipline_key'
      and conrelid = 'public.results'::regclass
  ) then
    alter table public.results
      add constraint results_shooter_league_round_discipline_key
      unique (shooter_id, league_id, round_id, discipline);
  end if;
end $$;

create index if not exists results_league_round_idx on public.results (league_id, round_id);
create index if not exists posts_league_published_idx on public.posts (league_id, published_at desc);
create index if not exists events_league_date_idx on public.events (league_id, event_date);
create index if not exists messages_league_created_idx on public.messages (league_id, created_at);
create index if not exists documents_league_created_idx on public.documents (league_id, created_at);

alter table public.leagues enable row level security;

drop policy if exists "Lige su javno čitljive" on public.leagues;
create policy "Lige su javno čitljive" on public.leagues for select using (true);

drop policy if exists "Administrator upravlja ligama" on public.leagues;
create policy "Administrator upravlja ligama" on public.leagues for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

grant select on public.leagues to anon, authenticated;
grant insert, update, delete on public.leagues to authenticated;
