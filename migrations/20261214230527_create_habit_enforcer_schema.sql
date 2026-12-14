-- Habit Enforcer schema: profiles, habits, check-ins and breach strikes.
-- Every table is owner-only. A user can only reference their own habits.

create table public.profiles (
  id                text primary key default auth.uid() references auth."user"(id) on delete cascade,
  display_name      text not null default 'Operator',
  enforcement_level text not null default 'strict'
                    check (enforcement_level in ('gentle', 'strict', 'brutal')),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_select_own" on public.profiles for select
  to authenticated using ((select auth.uid()) = id);
create policy "profiles_insert_own" on public.profiles for insert
  to authenticated with check ((select auth.uid()) = id);
create policy "profiles_update_own" on public.profiles for update
  to authenticated using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

grant select, insert, update on public.profiles to authenticated;

create table public.habits (
  id          bigint generated always as identity primary key,
  owner_id    text not null default auth.uid() references auth."user"(id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 80),
  emoji       text not null default '◆' check (char_length(emoji) between 1 and 8),
  color       text not null default 'lime'
              check (color in ('lime', 'amber', 'sky', 'rose', 'violet', 'bone')),
  days        smallint[] not null default '{0,1,2,3,4,5,6}'
              check (array_length(days, 1) between 1 and 7)
              check (days <@ array[0,1,2,3,4,5,6]::smallint[]),
  stake       integer not null default 10 check (stake between 1 and 100),
  start_date  date not null default current_date,
  archived_at timestamptz,
  created_at  timestamptz not null default now()
);

create index habits_owner_idx on public.habits (owner_id);

alter table public.habits enable row level security;

create policy "habits_select_own" on public.habits for select
  to authenticated using ((select auth.uid()) = owner_id);
create policy "habits_insert_own" on public.habits for insert
  to authenticated with check ((select auth.uid()) = owner_id);
create policy "habits_update_own" on public.habits for update
  to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy "habits_delete_own" on public.habits for delete
  to authenticated using ((select auth.uid()) = owner_id);

grant select, insert, update, delete on public.habits to authenticated;

create table public.checkins (
  id           bigint generated always as identity primary key,
  owner_id     text not null default auth.uid() references auth."user"(id) on delete cascade,
  habit_id     bigint not null references public.habits(id) on delete cascade,
  checkin_date date not null,
  status       text not null check (status in ('done', 'skipped')),
  late         boolean not null default false,
  note         text check (char_length(note) <= 500),
  created_at   timestamptz not null default now(),
  unique (habit_id, checkin_date)
);

create index checkins_owner_idx on public.checkins (owner_id, checkin_date);

alter table public.checkins enable row level security;

create policy "checkins_select_own" on public.checkins for select
  to authenticated using ((select auth.uid()) = owner_id);
create policy "checkins_insert_own" on public.checkins for insert
  to authenticated with check (
    (select auth.uid()) = owner_id
    and exists (
      select 1 from public.habits h
      where h.id = habit_id and h.owner_id = (select auth.uid())
    )
  );
create policy "checkins_update_own" on public.checkins for update
  to authenticated using ((select auth.uid()) = owner_id)
  with check (
    (select auth.uid()) = owner_id
    and exists (
      select 1 from public.habits h
      where h.id = habit_id and h.owner_id = (select auth.uid())
    )
  );
create policy "checkins_delete_own" on public.checkins for delete
  to authenticated using ((select auth.uid()) = owner_id);

grant select, insert, update, delete on public.checkins to authenticated;

create table public.strikes (
  id              bigint generated always as identity primary key,
  owner_id        text not null default auth.uid() references auth."user"(id) on delete cascade,
  habit_id        bigint not null references public.habits(id) on delete cascade,
  missed_date     date not null,
  stake           integer not null check (stake between 1 and 100),
  resolved        boolean not null default false,
  resolution      text check (resolution in ('penance', 'late', 'forgiven')),
  resolution_note text check (char_length(resolution_note) <= 500),
  resolved_at     timestamptz,
  created_at      timestamptz not null default now(),
  unique (habit_id, missed_date)
);

create index strikes_owner_idx on public.strikes (owner_id, resolved);

alter table public.strikes enable row level security;

create policy "strikes_select_own" on public.strikes for select
  to authenticated using ((select auth.uid()) = owner_id);
create policy "strikes_insert_own" on public.strikes for insert
  to authenticated with check (
    (select auth.uid()) = owner_id
    and exists (
      select 1 from public.habits h
      where h.id = habit_id and h.owner_id = (select auth.uid())
    )
  );
create policy "strikes_update_own" on public.strikes for update
  to authenticated using ((select auth.uid()) = owner_id)
  with check (
    (select auth.uid()) = owner_id
    and exists (
      select 1 from public.habits h
      where h.id = habit_id and h.owner_id = (select auth.uid())
    )
  );
create policy "strikes_delete_own" on public.strikes for delete
  to authenticated using ((select auth.uid()) = owner_id);

grant select, insert, update, delete on public.strikes to authenticated;
