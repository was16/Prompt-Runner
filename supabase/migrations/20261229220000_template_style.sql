-- P7: a description, slide colors and fonts, and one save for the whole template.

-- The app checks the color and font against its config, so adding one needs no migration.
alter table public.prompt_templates
  add column description text not null default '' check (char_length(description) <= 200),
  add column deck_color text not null default 'graphite',
  add column deck_font text not null default 'outfit-inter';

-- Copied from the template or chosen for the run. Null for runs from before this change.
alter table public.runs
  add column deck_color text,
  add column deck_font text;

drop function public.create_prompt_template(text, text, text, text, uuid);

create function public.create_prompt_template(
  p_name text,
  p_system_prompt text,
  p_provider text,
  p_model text,
  p_created_by uuid,
  p_description text default '',
  p_deck_color text default 'graphite',
  p_deck_font text default 'outfit-inter'
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_template_id uuid;
  v_version_id uuid;
begin
  insert into public.prompt_templates (name, description, deck_color, deck_font)
  values (p_name, p_description, p_deck_color, p_deck_font)
  returning id into v_template_id;

  insert into public.prompt_versions (template_id, version, system_prompt, provider, model, created_by)
  values (v_template_id, 1, p_system_prompt, p_provider, p_model, p_created_by)
  returning id into v_version_id;

  update public.prompt_templates set current_version_id = v_version_id where id = v_template_id;
  return v_template_id;
end;
$$;

-- Saves the prompt through save_prompt_version, which locks the template and refuses a stale
-- version. An error there undoes everything, so details and prompt are saved together or not at all.
-- Returns the new version number, or null when the prompt did not change.
create function public.save_template(
  p_template_id uuid,
  p_expected_version integer,
  p_name text,
  p_description text,
  p_active boolean,
  p_deck_color text,
  p_deck_font text,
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
  v_version integer;
begin
  v_version := public.save_prompt_version(
    p_template_id, p_expected_version, p_system_prompt, p_provider, p_model, p_created_by
  );

  update public.prompt_templates
  set name = p_name,
      description = p_description,
      active = p_active,
      deck_color = p_deck_color,
      deck_font = p_deck_font
  where id = p_template_id;

  return v_version;
end;
$$;

revoke all on function public.create_prompt_template(text, text, text, text, uuid, text, text, text)
  from public, anon, authenticated;
revoke all on function public.save_template(uuid, integer, text, text, boolean, text, text, text, text, text, uuid)
  from public, anon, authenticated;
grant execute on function public.create_prompt_template(text, text, text, text, uuid, text, text, text)
  to service_role;
grant execute on function public.save_template(uuid, integer, text, text, boolean, text, text, text, text, text, uuid)
  to service_role;
