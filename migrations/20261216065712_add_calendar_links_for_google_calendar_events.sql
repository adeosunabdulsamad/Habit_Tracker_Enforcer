-- Google Calendar event links for habits.
-- Owner-only RLS. Inserts and updates must reference a habit owned by auth.uid().
-- Deleting a habit cascades to its link; the app deletes the Google event first.

create table public.calendar_links (
  id              bigint generated always as identity primary key,
  owner_id        text not null default auth.uid() references auth."user"(id) on delete cascade,
  habit_id        bigint not null references public.habits(id) on delete cascade,
  google_event_id text not null check (char_length(google_event_id) between 5 and 1024),
  calendar_id     text not null default 'primary' check (char_length(calendar_id) between 1 and 256),
  created_at      timestamptz not null default now(),
  unique (habit_id)
);

create index calendar_links_owner_idx on public.calendar_links (owner_id);

alter table public.calendar_links enable row level security;

create policy "calendar_links_select_own" on public.calendar_links for select
  to authenticated using ((select auth.uid()) = owner_id);
create policy "calendar_links_insert_own" on public.calendar_links for insert
  to authenticated with check (
    (select auth.uid()) = owner_id
    and exists (
      select 1 from public.habits h
      where h.id = habit_id and h.owner_id = (select auth.uid())
    )
  );
create policy "calendar_links_update_own" on public.calendar_links for update
  to authenticated using ((select auth.uid()) = owner_id)
  with check (
    (select auth.uid()) = owner_id
    and exists (
      select 1 from public.habits h
      where h.id = habit_id and h.owner_id = (select auth.uid())
    )
  );
create policy "calendar_links_delete_own" on public.calendar_links for delete
  to authenticated using ((select auth.uid()) = owner_id);

grant select, insert, update, delete on public.calendar_links to authenticated;
