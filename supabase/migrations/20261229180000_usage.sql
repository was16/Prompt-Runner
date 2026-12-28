-- P5: totals for the admin usage page. Calculated here because the API returns at most 1,000 rows.

create index runs_created_at_idx on public.runs (created_at desc);

-- A finished run without a cost is unknown, not free. The exception is a run whose provider was
-- not set up: nothing was called, so nothing was spent.
create function private.has_unknown_cost(run public.runs)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select run.status in ('done', 'failed')
    and run.cost_estimate is null
    and run.error is distinct from 'not_configured';
$$;

create function public.usage_by_template(p_from timestamptz, p_to timestamptz)
returns table (
  template_id uuid,
  template_name text,
  provider text,
  model text,
  runs bigint,
  failed_runs bigint,
  tokens_in bigint,
  tokens_out bigint,
  cost numeric,
  unknown_cost_runs bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    template.id,
    template.name,
    version.provider,
    version.model,
    count(*),
    count(*) filter (where run.status = 'failed'),
    coalesce(sum(run.tokens_in), 0),
    coalesce(sum(run.tokens_out), 0),
    coalesce(sum(run.cost_estimate), 0),
    count(*) filter (where private.has_unknown_cost(run))
  from public.runs as run
  join public.prompt_versions as version on version.id = run.template_version_id
  join public.prompt_templates as template on template.id = version.template_id
  where run.created_at >= p_from and run.created_at < p_to
  group by template.id, version.provider, version.model
  order by 9 desc, 5 desc, template.name, version.model;
$$;

create function public.usage_by_month(p_from timestamptz, p_to timestamptz)
returns table (
  month text,
  runs bigint,
  failed_runs bigint,
  tokens_in bigint,
  tokens_out bigint,
  cost numeric,
  unknown_cost_runs bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    to_char(run.created_at at time zone 'UTC', 'YYYY-MM'),
    count(*),
    count(*) filter (where run.status = 'failed'),
    coalesce(sum(run.tokens_in), 0),
    coalesce(sum(run.tokens_out), 0),
    coalesce(sum(run.cost_estimate), 0),
    count(*) filter (where private.has_unknown_cost(run))
  from public.runs as run
  where run.created_at >= p_from and run.created_at < p_to
  group by 1
  order by 1 desc;
$$;

revoke all on function private.has_unknown_cost(public.runs) from public;
revoke all on function public.usage_by_template(timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.usage_by_month(timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.usage_by_template(timestamptz, timestamptz) to service_role;
grant execute on function public.usage_by_month(timestamptz, timestamptz) to service_role;
