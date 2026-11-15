-- WaT database schema for Supabase
-- Run this entire file in Supabase → SQL Editor → New query.

create extension if not exists pgcrypto;

create table if not exists public.dictionaries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  language text not null check (language in ('Serbian', 'Belarusian', 'English')),
  language_code text not null check (language_code in ('sr', 'be', 'en')),
  created_at timestamptz not null default now()
);

create table if not exists public.words (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  dictionary_id uuid not null references public.dictionaries(id) on delete cascade,
  word text not null,
  transliteration text not null default '',
  translation text not null default '',
  example text not null default '',
  note text not null default '',
  review_stage integer not null default 0,
  last_reviewed timestamptz,
  due_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null check (action in ('word_added', 'word_learned', 'word_reviewed')),
  word_id uuid references public.words(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists dictionaries_user_id_idx on public.dictionaries(user_id);
create index if not exists words_user_id_idx on public.words(user_id);
create index if not exists words_dictionary_id_idx on public.words(dictionary_id);
create index if not exists words_due_at_idx on public.words(due_at);
create index if not exists activities_user_created_idx on public.activities(user_id, created_at desc);

alter table public.dictionaries enable row level security;
alter table public.words enable row level security;
alter table public.activities enable row level security;

drop policy if exists "Users manage their own dictionaries" on public.dictionaries;
create policy "Users manage their own dictionaries" on public.dictionaries
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage their own words" on public.words;
create policy "Users manage their own words" on public.words
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage their own activities" on public.activities;
create policy "Users manage their own activities" on public.activities
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);