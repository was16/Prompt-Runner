-- P5a: provider and email keys, set by admins in the app and encrypted by Supabase Vault.

create extension if not exists supabase_vault with schema vault;

create table public.integrations (
  id text primary key check (id in ('anthropic', 'openai', 'gemini', 'ollama', 'resend')),
  -- The secret in vault.secrets. No foreign key: Vault's table belongs to its extension.
  secret_id uuid not null,
  hint text not null,
  sender text check (sender is null or id = 'resend'),
  updated_by uuid references public.profiles (user_id) on delete set null,
  updated_at timestamptz not null default now()
);

comment on table public.integrations is 'What the admin page shows. The keys themselves are in Vault.';
comment on column public.integrations.hint is 'The last characters of a key, or the full Ollama address.';

-- No policies: only the server reads this table, after checking that the caller is an admin.
alter table public.integrations enable row level security;
revoke all on public.integrations from anon, authenticated, service_role;
grant select on public.integrations to service_role;

-- Changes the row and the secret together, so neither is left without the other.
create function public.save_integration(
  p_id text,
  p_secret text,
  p_hint text,
  p_sender text,
  p_updated_by uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_secret_id uuid;
begin
  -- Two first saves at once would otherwise create two secrets.
  perform pg_advisory_xact_lock(hashtext('integrations/' || p_id));

  select secret_id into v_secret_id from public.integrations where id = p_id;
  if v_secret_id is null then
    v_secret_id := vault.create_secret(p_secret, 'integrations/' || p_id);
  else
    -- Overwrites the old value: no copy of it stays behind.
    perform vault.update_secret(v_secret_id, p_secret);
  end if;

  insert into public.integrations (id, secret_id, hint, sender, updated_by, updated_at)
  values (p_id, v_secret_id, p_hint, p_sender, p_updated_by, now())
  on conflict (id) do update set
    hint = excluded.hint,
    sender = excluded.sender,
    updated_by = excluded.updated_by,
    updated_at = excluded.updated_at;
end;
$$;

create function public.remove_integration(p_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_secret_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext('integrations/' || p_id));
  delete from public.integrations where id = p_id returning secret_id into v_secret_id;
  delete from vault.secrets where id = v_secret_id;
end;
$$;

create function public.read_integration(p_id text)
returns table (secret text, sender text)
language sql
stable
security definer
set search_path = ''
as $$
  select decrypted.decrypted_secret, integration.sender
  from public.integrations as integration
  join vault.decrypted_secrets as decrypted on decrypted.id = integration.secret_id
  where integration.id = p_id;
$$;

revoke all on function public.save_integration(text, text, text, text, uuid) from public, anon, authenticated;
revoke all on function public.remove_integration(text) from public, anon, authenticated;
revoke all on function public.read_integration(text) from public, anon, authenticated;
grant execute on function public.save_integration(text, text, text, text, uuid) to service_role;
grant execute on function public.remove_integration(text) to service_role;
grant execute on function public.read_integration(text) to service_role;
