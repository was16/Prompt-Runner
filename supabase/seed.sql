-- LOCAL DEVELOPMENT ONLY. These passwords are public: never apply this file to a hosted project.
-- Both accounts use the password "local-dev-password".

-- The empty token columns are required: Supabase Auth cannot read them as null.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new
)
select
  '00000000-0000-0000-0000-000000000000', seed.id, 'authenticated', 'authenticated', seed.email,
  extensions.crypt('local-dev-password', extensions.gen_salt('bf')), now(),
  '{"provider": "email", "providers": ["email"]}', '{}', now(), now(),
  '', '', '', ''
from (values
  ('00000000-0000-4000-8000-000000000001'::uuid, 'admin@example.com'),
  ('00000000-0000-4000-8000-000000000002'::uuid, 'user@example.com')
) as seed (id, email);

insert into auth.identities (id, user_id, provider_id, provider, identity_data, created_at, updated_at)
select gen_random_uuid(), id, id::text, 'email',
  jsonb_build_object('sub', id::text, 'email', email, 'email_verified', true), now(), now()
from auth.users
where email in ('admin@example.com', 'user@example.com');

update public.profiles set role = 'admin' where email = 'admin@example.com';

insert into public.prompt_templates (id, name, description)
values (
  '00000000-0000-4000-8000-000000000010',
  'Project status deck',
  'Turns a project update into slides with figures, risks and next steps.'
);

insert into public.prompt_versions (id, template_id, version, system_prompt, provider, model, created_by)
values (
  '00000000-0000-4000-8000-000000000011',
  '00000000-0000-4000-8000-000000000010',
  1,
  'You turn a project update into a status deck for busy readers. Cover the overall situation, progress, risks, next steps and decisions needed, but skip topics the update does not mention and merge thin ones. Use only facts from the update, and keep all of its figures, dates and owners. Give each risk its impact and response when they are known. Write short, complete points in the language of the update.',
  'mock',
  'mock-deck',
  '00000000-0000-4000-8000-000000000001'
);

update public.prompt_templates
set current_version_id = '00000000-0000-4000-8000-000000000011'
where id = '00000000-0000-4000-8000-000000000010';
