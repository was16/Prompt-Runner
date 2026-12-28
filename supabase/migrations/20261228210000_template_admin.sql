-- P2: saving prompt versions atomically, immutable versions and the banner bucket.

-- Versions are never changed or removed. Foreign key actions run as the table owner,
-- so deleting an author still clears created_by.
revoke update, delete on public.prompt_versions from service_role;

create function public.create_prompt_template(
  p_name text,
  p_system_prompt text,
  p_provider text,
  p_model text,
  p_created_by uuid
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_template_id uuid;
  v_version_id uuid;
begin
  insert into public.prompt_templates (name) values (p_name) returning id into v_template_id;

  insert into public.prompt_versions (template_id, version, system_prompt, provider, model, created_by)
  values (v_template_id, 1, p_system_prompt, p_provider, p_model, p_created_by)
  returning id into v_version_id;

  update public.prompt_templates set current_version_id = v_version_id where id = v_template_id;
  return v_template_id;
end;
$$;

-- Returns the new version number, or null when nothing changed.
-- PTxyz error codes make the API answer with HTTP status xyz.
create function public.save_prompt_version(
  p_template_id uuid,
  p_expected_version integer,
  p_system_prompt text,
  p_provider text,
  p_model text,
  p_created_by uuid
)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_current public.prompt_versions;
  v_version_id uuid;
begin
  -- The lock makes simultaneous saves wait for each other.
  perform 1 from public.prompt_templates where id = p_template_id for update;
  if not found then
    raise exception 'Template not found' using errcode = 'PT404';
  end if;

  select versions.* into v_current
  from public.prompt_versions as versions
  join public.prompt_templates as templates on templates.current_version_id = versions.id
  where templates.id = p_template_id;

  if v_current.version is distinct from p_expected_version then
    raise exception 'The template was changed by someone else' using errcode = 'PT409';
  end if;

  if (v_current.system_prompt, v_current.provider, v_current.model)
    is not distinct from (p_system_prompt, p_provider, p_model) then
    return null;
  end if;

  insert into public.prompt_versions (template_id, version, system_prompt, provider, model, created_by)
  values (p_template_id, p_expected_version + 1, p_system_prompt, p_provider, p_model, p_created_by)
  returning id into v_version_id;

  update public.prompt_templates set current_version_id = v_version_id where id = p_template_id;
  return p_expected_version + 1;
end;
$$;

revoke all on function public.create_prompt_template(text, text, text, text, uuid)
  from public, anon, authenticated;
revoke all on function public.save_prompt_version(uuid, integer, text, text, text, uuid)
  from public, anon, authenticated;
grant execute on function public.create_prompt_template(text, text, text, text, uuid) to service_role;
grant execute on function public.save_prompt_version(uuid, integer, text, text, text, uuid) to service_role;

-- No policies on purpose: browsers only get signed URLs created by the server.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('banners', 'banners', false, 2097152, array['image/png', 'image/jpeg']);
