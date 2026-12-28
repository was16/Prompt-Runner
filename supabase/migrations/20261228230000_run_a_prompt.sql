-- P3: running prompts. Gemini replaces Mistral in the list of providers.

alter table public.prompt_versions drop constraint prompt_versions_provider_check;
alter table public.prompt_versions add constraint prompt_versions_provider_check
  check (provider in ('anthropic', 'openai', 'gemini', 'ollama', 'mock'));

-- One unfinished run per user, even when two requests arrive at the same instant.
create unique index runs_one_active_per_user_idx on public.runs (user_id)
  where status in ('queued', 'running');

comment on column public.runs.error is 'Error code; src/server/runs/run-errors.ts turns it into a message';
comment on column public.runs.cost_estimate is 'US dollars; null when the price of the model is unknown';
