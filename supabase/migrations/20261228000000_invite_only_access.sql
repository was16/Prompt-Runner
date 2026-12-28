-- P1: profiles, templates, versions and runs, with the access rules that protect them.
-- Browsers only ever read. Every write goes through src/server/ with the secret key.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- Tables ---------------------------------------------------------------------

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  role text not null default 'user' check (role in ('admin', 'user')),
  -- Null while the invitation is pending.
  confirmed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.prompt_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  current_version_id uuid,
  banner_path text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.prompt_versions (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.prompt_templates (id),
  version integer not null check (version > 0),
  system_prompt text not null,
  provider text not null check (provider in ('anthropic', 'openai', 'mistral', 'ollama', 'mock')),
  model text not null,
  created_by uuid references public.profiles (user_id) on delete set null,
  created_at timestamptz not null default now(),
  unique (template_id, version),
  unique (id, template_id)
);

-- The composite key guarantees that the current version belongs to the same template.
alter table public.prompt_templates
  add constraint prompt_templates_current_version_fkey
  foreign key (current_version_id, id) references public.prompt_versions (id, template_id);

create table public.runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  template_version_id uuid not null references public.prompt_versions (id),
  -- Copied at creation: users cannot read prompt_versions, and history must survive a rename.
  template_name text not null,
  input text not null,
  status text not null default 'queued' check (status in ('queued', 'running', 'done', 'failed')),
  output_json jsonb,
  output_text text,
  pptx_path text,
  tokens_in integer,
  tokens_out integer,
  cost_estimate numeric(12, 6),
  error text,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);

create index runs_user_id_created_at_idx on public.runs (user_id, created_at desc);
create index runs_template_version_id_idx on public.runs (template_version_id);

-- Profiles follow auth.users --------------------------------------------------

create function private.sync_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id, email, confirmed_at)
  values (new.id, new.email, new.email_confirmed_at)
  on conflict (user_id) do update
    set email = excluded.email,
        confirmed_at = excluded.confirmed_at;
  return new;
end;
$$;

revoke all on function private.sync_profile() from public;

create trigger sync_profile
  after insert or update of email, email_confirmed_at on auth.users
  for each row execute function private.sync_profile();

-- Access rules ----------------------------------------------------------------

-- Security definer: reading profiles inside a profiles policy would recurse forever.
create function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where user_id = (select auth.uid()) and role = 'admin'
  );
$$;

revoke all on function private.is_admin() from public;
grant execute on function private.is_admin() to authenticated;

alter table public.profiles enable row level security;
alter table public.prompt_templates enable row level security;
alter table public.prompt_versions enable row level security;
alter table public.runs enable row level security;

revoke all on public.profiles, public.prompt_templates, public.prompt_versions, public.runs
  from anon, authenticated;
grant select on public.profiles, public.prompt_templates, public.prompt_versions, public.runs
  to authenticated;
grant select, insert, update, delete
  on public.profiles, public.prompt_templates, public.prompt_versions, public.runs
  to service_role;

create policy "Read own profile, admins read all"
  on public.profiles for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

create policy "Read active templates, admins read all"
  on public.prompt_templates for select to authenticated
  using (active or (select private.is_admin()));

create policy "Only admins read prompt versions"
  on public.prompt_versions for select to authenticated
  using ((select private.is_admin()));

create policy "Read own runs, admins read all"
  on public.runs for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
