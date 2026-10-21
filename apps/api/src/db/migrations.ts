/**
 * Ordered, versioned migrations. Every table that holds organization data gets
 * row-level security (RLS) with the same policy, enforced by PostgreSQL itself.
 */
export interface Migration {
  version: number;
  name: string;
  sql: string;
}

/** Tables holding organization data. The RLS section of the last migration is generated from this list. */
export const TENANT_TABLES = [
  'users',
  'sessions',
  'api_tokens',
  'sso_providers',
  'sso_states',
  'idempotency_keys',
  'audit_checkpoints',
  'backups',
  'object_types',
  'relationship_types',
  'viewpoints',
  'definition_components',
  'applied_templates',
  'objects',
  'object_versions',
  'relationships',
  'diagrams',
  'diagram_versions',
  'governance_policy',
  'workflow_definitions',
  'change_sets',
  'change_set_items',
  'workflow_events',
  'notifications',
  'tasks',
  'questionnaires',
  'questionnaire_assignments',
] as const;

/** Append-only tables: the application role may only read and insert. */
export const APPEND_ONLY_TABLES = ['audit_log'] as const;

const core = `
create table orgs (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_en text not null,
  name_ar text not null,
  created_at timestamptz not null default now()
);

create table users (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id),
  username text not null,
  name text not null,
  role text not null check (role in ('administrator','architect','contributor','viewer','auditor')),
  password_hash text not null,
  status text not null default 'active' check (status in ('active','disabled')),
  failed_attempts int not null default 0,
  locked_until timestamptz,
  mfa_enabled boolean not null default false,
  mfa_secret text,
  mfa_pending_secret text,
  mfa_recovery jsonb not null default '[]'::jsonb,
  locale text not null default 'en',
  external_id text,
  created_at timestamptz not null default now(),
  last_login_at timestamptz
);
create index users_org_idx on users(org_id);
create unique index users_username_lower_idx on users(lower(username));

create table sessions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id),
  user_id uuid not null references users(id) on delete cascade,
  secret_hash text not null,
  kind text not null default 'password',
  pending_mfa boolean not null default false,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  last_seen_at timestamptz not null default now(),
  ip text,
  user_agent text,
  revoked_at timestamptz
);
create index sessions_user_idx on sessions(user_id);

create table api_tokens (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id),
  user_id uuid not null references users(id) on delete cascade,
  name text not null,
  scope text not null default 'read' check (scope in ('read','write')),
  secret_hash text not null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  expires_at timestamptz,
  revoked_at timestamptz
);

create table sso_providers (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id),
  kind text not null check (kind in ('oidc','saml')),
  enabled boolean not null default false,
  config jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  unique (org_id, kind)
);

create table sso_states (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id),
  kind text not null,
  state text not null unique,
  nonce text,
  verifier text,
  created_at timestamptz not null default now()
);

create table idempotency_keys (
  org_id uuid not null references orgs(id),
  user_id uuid not null,
  key text not null,
  method text not null,
  path text not null,
  request_hash text not null,
  status int,
  response jsonb,
  created_at timestamptz not null default now(),
  primary key (org_id, user_id, key)
);

create function app_org() returns uuid language sql stable as $$
  select nullif(current_setting('app.org_id', true), '')::uuid
$$;

-- Pre-login lookup: the only way to find the organization of a username without a session.
create function sys_user_org(p_username text) returns uuid language sql stable security definer as $$
  select org_id from users where lower(username) = lower(p_username)
$$;

-- Pre-login lookup of an organization by its public slug (used by single sign-on entry points).
create function sys_org_by_slug(p_slug text) returns uuid language sql stable security definer as $$
  select id from orgs where slug = p_slug
$$;
`;

const metamodelRepo = `
create table object_types (
  org_id uuid not null references orgs(id),
  key text not null,
  layer text not null,
  name_en text not null,
  name_ar text not null,
  archimate text,
  attributes jsonb not null default '[]'::jsonb,
  is_standard boolean not null default true,
  source text not null default 'standard',
  primary key (org_id, key)
);

create table relationship_types (
  org_id uuid not null references orgs(id),
  key text not null,
  relation text not null,
  source_type text not null,
  target_type text not null,
  name_en text not null,
  name_ar text not null,
  is_standard boolean not null default true,
  source text not null default 'standard',
  primary key (org_id, key)
);

create table viewpoints (
  org_id uuid not null references orgs(id),
  key text not null,
  name_en text not null,
  name_ar text not null,
  domain text not null,
  origin text not null,
  types jsonb not null default '[]'::jsonb,
  primary key (org_id, key)
);

create table definition_components (
  org_id uuid not null references orgs(id),
  key text not null,
  name_en text not null,
  name_ar text not null,
  domain text not null,
  types jsonb not null default '[]'::jsonb,
  primary key (org_id, key)
);

create table applied_templates (
  org_id uuid not null references orgs(id),
  template_key text not null,
  applied_at timestamptz not null default now(),
  applied_by uuid,
  primary key (org_id, template_key)
);

create table objects (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id),
  type_key text not null,
  name text not null,
  name_ar text,
  description text,
  status text not null default 'active' check (status in ('active','retired')),
  attributes jsonb not null default '{}'::jsonb,
  version int not null default 1,
  created_by uuid,
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index objects_org_type_idx on objects(org_id, type_key);

create table object_versions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id),
  object_id uuid not null,
  version int not null,
  action text not null,
  snapshot jsonb not null,
  changed_by uuid,
  change_set_id uuid,
  changed_at timestamptz not null default now()
);
create index object_versions_obj_idx on object_versions(object_id);

create table relationships (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id),
  relation text not null,
  type_key text not null,
  source_id uuid not null references objects(id) on delete cascade,
  target_id uuid not null references objects(id) on delete cascade,
  label text,
  created_by uuid,
  created_at timestamptz not null default now(),
  unique (org_id, relation, source_id, target_id)
);
create index relationships_source_idx on relationships(source_id);
create index relationships_target_idx on relationships(target_id);

create table diagrams (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id),
  name text not null,
  viewpoint_key text,
  description text,
  content jsonb not null default '{"nodes":[],"edges":[]}'::jsonb,
  version int not null default 1,
  created_by uuid,
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table diagram_versions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id),
  diagram_id uuid not null references diagrams(id) on delete cascade,
  version int not null,
  name text not null,
  content jsonb not null,
  note text,
  saved_by uuid,
  saved_at timestamptz not null default now()
);
create index diagram_versions_idx on diagram_versions(diagram_id);
`;

const governance = `
create table governance_policy (
  org_id uuid primary key references orgs(id),
  governed_types jsonb not null default '[]'::jsonb,
  approver_roles jsonb not null default '["administrator","architect"]'::jsonb,
  allow_self_approval boolean not null default false,
  workflow_key text not null default 'standard_change',
  updated_by uuid,
  updated_at timestamptz not null default now()
);

create table workflow_definitions (
  org_id uuid not null references orgs(id),
  key text not null,
  definition jsonb not null,
  enabled boolean not null default true,
  primary key (org_id, key)
);

create table change_sets (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id),
  number int not null,
  title text not null,
  description text,
  source text not null default 'user' check (source in ('user','import','ai','questionnaire')),
  status text not null default 'draft',
  workflow_key text not null,
  created_by uuid not null,
  created_at timestamptz not null default now(),
  submitted_at timestamptz,
  decided_at timestamptz,
  applied_at timestamptz,
  unique (org_id, number)
);
create index change_sets_org_status_idx on change_sets(org_id, status);

create table change_set_items (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id),
  change_set_id uuid not null references change_sets(id) on delete cascade,
  seq int not null,
  op text not null check (op in ('create_object','update_object','delete_object','create_relationship','delete_relationship')),
  target_id uuid,
  base_version int,
  payload jsonb not null default '{}'::jsonb,
  summary text not null,
  created_at timestamptz not null default now()
);
create index change_set_items_cs_idx on change_set_items(change_set_id);

create table workflow_events (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id),
  subject_type text not null,
  subject_id uuid not null,
  from_state text not null,
  to_state text not null,
  transition text not null,
  actor_id uuid,
  actor_name text,
  comment text,
  created_at timestamptz not null default now()
);
create index workflow_events_subject_idx on workflow_events(subject_id);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id),
  user_id uuid not null references users(id) on delete cascade,
  kind text not null,
  params jsonb not null default '{}'::jsonb,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on notifications(user_id, created_at desc);

create table tasks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id),
  title text not null,
  description text,
  assignee_id uuid references users(id),
  created_by uuid,
  due_date date,
  status text not null default 'open' check (status in ('open','done','cancelled')),
  related_type text,
  related_id uuid,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table questionnaires (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id),
  title text not null,
  description text,
  target_type text not null,
  attribute_keys jsonb not null default '[]'::jsonb,
  status text not null default 'active' check (status in ('active','closed')),
  created_by uuid,
  created_at timestamptz not null default now()
);

create table questionnaire_assignments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id),
  questionnaire_id uuid not null references questionnaires(id) on delete cascade,
  object_id uuid not null references objects(id) on delete cascade,
  assignee_id uuid not null references users(id),
  task_id uuid,
  status text not null default 'pending' check (status in ('pending','answered')),
  answers jsonb,
  change_set_id uuid,
  answered_at timestamptz
);
create index questionnaire_assignments_idx on questionnaire_assignments(questionnaire_id);
`;

const security = `
create table audit_log (
  org_id uuid not null references orgs(id),
  seq bigint not null,
  id uuid not null default gen_random_uuid(),
  ts timestamptz not null default clock_timestamp(),
  actor_id uuid,
  actor_name text,
  action text not null,
  entity_type text,
  entity_id text,
  result text not null default 'success' check (result in ('success','failure','denied')),
  details jsonb not null default '{}'::jsonb,
  ip text,
  prev_hash text not null,
  hash text not null,
  primary key (org_id, seq)
);

-- Canonical hash of an audit row: used by the insert trigger and by the verifier.
create function audit_row_hash(
  p_org uuid, p_seq bigint, p_ts timestamptz, p_actor uuid, p_actor_name text, p_action text,
  p_entity_type text, p_entity_id text, p_result text, p_details jsonb, p_prev text
) returns text language sql immutable as $$
  select encode(sha256(convert_to(concat_ws('|',
    p_org::text, p_seq::text,
    to_char(p_ts at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
    coalesce(p_actor::text, ''), coalesce(p_actor_name, ''), p_action,
    coalesce(p_entity_type, ''), coalesce(p_entity_id, ''), p_result,
    coalesce(p_details::text, ''), p_prev), 'UTF8')), 'hex')
$$;

-- The chain is built inside the database so the application cannot choose sequence numbers or hashes.
create function audit_chain() returns trigger language plpgsql security definer as $$
declare
  last_seq bigint;
  last_hash text;
begin
  perform pg_advisory_xact_lock(hashtext('audit:' || new.org_id::text));
  select seq, hash into last_seq, last_hash from audit_log where org_id = new.org_id order by seq desc limit 1;
  new.seq := coalesce(last_seq, 0) + 1;
  new.prev_hash := coalesce(last_hash, repeat('0', 64));
  new.ts := clock_timestamp();
  new.hash := audit_row_hash(new.org_id, new.seq, new.ts, new.actor_id, new.actor_name, new.action,
    new.entity_type, new.entity_id, new.result, new.details, new.prev_hash);
  return new;
end $$;

create trigger audit_log_chain before insert on audit_log for each row execute function audit_chain();

create function audit_immutable() returns trigger language plpgsql as $$
begin
  raise exception 'audit_log is append-only' using errcode = 'insufficient_privilege';
end $$;

create trigger audit_log_no_update before update or delete on audit_log for each row execute function audit_immutable();
create trigger audit_log_no_truncate before truncate on audit_log for each statement execute function audit_immutable();

create table audit_checkpoints (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id),
  seq bigint not null,
  hash text not null,
  signed_at timestamptz not null default now(),
  signature text not null,
  key_id text not null,
  created_by uuid
);

create table backups (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id),
  filename text not null,
  size_bytes bigint not null,
  sha256 text not null,
  row_counts jsonb not null default '{}'::jsonb,
  created_by uuid,
  created_at timestamptz not null default now(),
  restore_test jsonb,
  restore_tested_at timestamptz
);
`;

/**
 * Lets the database user of the application switch to the unprivileged role `atlas_app`. Run at every start,
 * so it also repairs a database that was migrated by another user. PostgreSQL 16 and later need an explicit
 * SET option: the creator of a role only gets ADMIN by default.
 */
export const ROLE_ACCESS_SQL = `do $$ declare can_switch boolean; begin
  if current_setting('server_version_num')::int >= 160000 then
    can_switch := pg_has_role(current_user, 'atlas_app', 'SET');
    if not can_switch then execute format('grant atlas_app to %I with set true', current_user); end if;
  else
    can_switch := pg_has_role(current_user, 'atlas_app', 'MEMBER');
    if not can_switch then execute format('grant atlas_app to %I', current_user); end if;
  end if;
exception when insufficient_privilege then
  raise exception 'The database user needs the CREATEROLE privilege, or an administrator must run: GRANT atlas_app TO %', current_user;
end $$;`;

function rlsSql(): string {
  const parts: string[] = [
    // The application role has no privileges of its own. (Membership is checked at every start, see ROLE_ACCESS_SQL.)
    `do $$ begin
       if not exists (select 1 from pg_roles where rolname = 'atlas_app') then
         create role atlas_app nologin;
       end if;
     end $$;`,
    `grant usage on schema public to atlas_app;`,
    `grant execute on function app_org() to atlas_app;`,
    `grant execute on function sys_user_org(text) to atlas_app;`,
    `grant execute on function sys_org_by_slug(text) to atlas_app;`,
    // orgs: a tenant can only see its own row and cannot change it
    `alter table orgs enable row level security;`,
    `create policy tenant_isolation on orgs using (id = app_org());`,
    `grant select on orgs to atlas_app;`,
  ];
  for (const t of TENANT_TABLES) {
    parts.push(
      `alter table ${t} enable row level security;`,
      `create policy tenant_isolation on ${t} using (org_id = app_org()) with check (org_id = app_org());`,
      `grant select, insert, update, delete on ${t} to atlas_app;`,
    );
  }
  for (const t of APPEND_ONLY_TABLES) {
    parts.push(
      `alter table ${t} enable row level security;`,
      `create policy tenant_read on ${t} for select using (org_id = app_org());`,
      `create policy tenant_insert on ${t} for insert with check (org_id = app_org());`,
      `grant select, insert on ${t} to atlas_app;`,
    );
  }
  parts.push(`grant usage, select on all sequences in schema public to atlas_app;`);
  return parts.join('\n');
}

export const MIGRATIONS: Migration[] = [
  { version: 1, name: 'core_identity', sql: core },
  { version: 2, name: 'metamodel_repository', sql: metamodelRepo },
  { version: 3, name: 'governance_workflow', sql: governance },
  { version: 4, name: 'security_audit_backups', sql: security },
  { version: 5, name: 'row_level_security', sql: rlsSql() },
];
