create table if not exists public.wat_user_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.wat_user_data enable row level security;
revoke all on table public.wat_user_data from anon, public;
grant select, insert, update on table public.wat_user_data to authenticated;

drop policy if exists "Users can read own WaT state" on public.wat_user_data;
create policy "Users can read own WaT state"
  on public.wat_user_data for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own WaT state" on public.wat_user_data;
create policy "Users can insert own WaT state"
  on public.wat_user_data for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own WaT state" on public.wat_user_data;
create policy "Users can update own WaT state"
  on public.wat_user_data for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create index if not exists wat_user_data_updated_at_idx
  on public.wat_user_data (updated_at desc);
