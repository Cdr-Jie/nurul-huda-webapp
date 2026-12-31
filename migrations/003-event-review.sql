-- One-time migration. Confirm the existing active set is public before running.
begin;
alter table public.events
  add column approval_status text not null default 'pending'
    check (approval_status in ('pending', 'approved', 'rejected')),
  add column submitted_by text,
  add column reviewed_by text,
  add column reviewed_at timestamptz,
  add column revision integer not null default 1,
  add constraint independent_review check (reviewed_by is null or reviewed_by <> submitted_by);

update public.events set approval_status = 'approved' where is_active is true;
alter table public.events enable row level security;
revoke all on public.events from public, anon, authenticated;
grant select (id,title,date,description,organizer,image_url,is_active,approval_status)
  on public.events to anon, authenticated;
-- A restrictive policy also limits pre-existing permissive SELECT policies.
create policy approved_only on public.events as restrictive for select to anon, authenticated
  using (is_active and approval_status = 'approved');
create policy published_events on public.events for select to anon, authenticated
  using (is_active and approval_status = 'approved');
commit;
