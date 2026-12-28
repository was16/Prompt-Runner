-- P4: the email sent for each run, and private storage for the generated decks.

create table public.deliveries (
  -- One row per run: a run is emailed at most once.
  run_id uuid primary key references public.runs (id) on delete cascade,
  -- Copied when sending: the account's address may change later.
  to_email text not null,
  status text not null default 'pending' check (status in ('pending', 'sent', 'logged', 'failed')),
  error text,
  provider_message_id text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

comment on column public.deliveries.status is '`logged`: email is turned off on the server, so nothing was sent.';
comment on column public.deliveries.error is 'A short code. Never the provider''s message, which can contain addresses.';

alter table public.deliveries enable row level security;
revoke all on public.deliveries from anon, authenticated, service_role;
grant select on public.deliveries to authenticated;
grant select, insert, update on public.deliveries to service_role;

-- The subquery follows the policy on runs: owners see their own, admins see all.
create policy "Read deliveries of readable runs"
  on public.deliveries for select to authenticated
  using (exists (select 1 from public.runs where runs.id = run_id));

-- No storage policies: only the server reads and writes these files.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'decks', 'decks', false, 5242880,
  array['application/vnd.openxmlformats-officedocument.presentationml.presentation']
);
