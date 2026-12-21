/**
 * Ordered, versioned migrations. Every table that holds organization data gets
 * row-level security (RLS) with the same policy, enforced by PostgreSQL itself.
 */
export interface Migration {
  version: number;
  name: string;
  sql: string;
}

/** Tables created by migrations 1-4. Migration 5 generates their row-level security from this list. */
const BASE_TENANT_TABLES = [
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

/** Tables of the departments module (migration 6, which also enables their row-level security). */
const DEPARTMENT_TABLES = ['departments', 'project_requests', 'request_events'] as const;

/** Every table that holds organization data. */
export const TENANT_TABLES = [...BASE_TENANT_TABLES, ...DEPARTMENT_TABLES, 'department_budgets', 'request_allocations', 'project_expenses', 'licenses', 'department_delegates', 'decisions', 'decision_elements', 'decision_approvals', 'decision_events', 'audit_checkpoint_retirements', 'smart_proposals', 'inventory_requests', 'inventory_items', 'inventory_events', 'change_records'] as const;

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
 * Lets the database user of the application switch to the unprivileged role `bunyan_app`. Run at every start,
 * so it also repairs a database that was migrated by another user. PostgreSQL 16 and later need an explicit
 * SET option: the creator of a role only gets ADMIN by default.
 */
/**
 * Databases created before the product rename have the application role under its former name.
 * It is renamed in place (grants and policies follow the role), so no data or permission is lost.
 */
export const LEGACY_ROLE_RENAME_SQL = `do $$ begin
  if exists (select 1 from pg_roles where rolname = 'atlas_app') and not exists (select 1 from pg_roles where rolname = 'bunyan_app') then
    alter role atlas_app rename to bunyan_app;
  end if;
end $$;`;

export const ROLE_ACCESS_SQL = `do $$ declare can_switch boolean; begin
  if current_setting('server_version_num')::int >= 160000 then
    can_switch := pg_has_role(current_user, 'bunyan_app', 'SET');
    if not can_switch then execute format('grant bunyan_app to %I with set true', current_user); end if;
  else
    can_switch := pg_has_role(current_user, 'bunyan_app', 'MEMBER');
    if not can_switch then execute format('grant bunyan_app to %I', current_user); end if;
  end if;
exception when insufficient_privilege then
  raise exception 'The database user needs the CREATEROLE privilege, or an administrator must run: GRANT bunyan_app TO %', current_user;
end $$;`;

function rlsSql(): string {
  const parts: string[] = [
    // The application role has no privileges of its own. (Membership is checked at every start, see ROLE_ACCESS_SQL.)
    `do $$ begin
       if not exists (select 1 from pg_roles where rolname = 'bunyan_app') then
         create role bunyan_app nologin;
       end if;
     end $$;`,
    `grant usage on schema public to bunyan_app;`,
    `grant execute on function app_org() to bunyan_app;`,
    `grant execute on function sys_user_org(text) to bunyan_app;`,
    `grant execute on function sys_org_by_slug(text) to bunyan_app;`,
    // orgs: a tenant can only see its own row and cannot change it
    `alter table orgs enable row level security;`,
    `create policy tenant_isolation on orgs using (id = app_org());`,
    `grant select on orgs to bunyan_app;`,
  ];
  for (const t of BASE_TENANT_TABLES) {
    parts.push(
      `alter table ${t} enable row level security;`,
      `create policy tenant_isolation on ${t} using (org_id = app_org()) with check (org_id = app_org());`,
      `grant select, insert, update, delete on ${t} to bunyan_app;`,
    );
  }
  for (const t of APPEND_ONLY_TABLES) {
    parts.push(
      `alter table ${t} enable row level security;`,
      `create policy tenant_read on ${t} for select using (org_id = app_org());`,
      `create policy tenant_insert on ${t} for insert with check (org_id = app_org());`,
      `grant select, insert on ${t} to bunyan_app;`,
    );
  }
  parts.push(`grant usage, select on all sequences in schema public to bunyan_app;`);
  return parts.join('\n');
}


const departments = `
create table departments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id),
  parent_id uuid references departments(id),
  name_ar text not null,
  name_en text not null,
  manager_id uuid references users(id),
  advisor_id uuid references users(id),
  budget numeric(16,2) not null default 0 check (budget >= 0),
  scope_text text not null default '',
  directions_text text not null default '',
  characteristics_text text not null default '',
  profile_source text,
  profile_updated_at timestamptz,
  created_at timestamptz not null default now()
);
create index departments_parent_idx on departments(parent_id);

create table project_requests (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id),
  seq bigint generated by default as identity,
  department_id uuid not null references departments(id),
  requester_id uuid not null references users(id),
  title text not null,
  description text not null,
  amount numeric(16,2) not null check (amount >= 0),
  status text not null check (status in ('approved','rejected','consult','clarification','final_rejected')),
  decided_by text check (decided_by in ('budget','ai','advisor')),
  ai_verdict text check (ai_verdict in ('approve','reject','unavailable')),
  reason_code text,
  reason_text text,
  reason_params jsonb not null default '{}'::jsonb,
  consult_note text,
  advisor_id uuid references users(id),
  previous_request_id uuid references project_requests(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index project_requests_dept_idx on project_requests(department_id, created_at desc);

create table request_events (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id),
  request_id uuid not null references project_requests(id) on delete cascade,
  kind text not null,
  actor_id uuid,
  actor_name text,
  note text,
  created_at timestamptz not null default clock_timestamp()
);
create index request_events_request_idx on request_events(request_id, created_at);
`;

function departmentsRlsSql(): string {
  return DEPARTMENT_TABLES.flatMap((t) => [
    `alter table ${t} enable row level security;`,
    `create policy tenant_isolation on ${t} using (org_id = app_org()) with check (org_id = app_org());`,
    `grant select, insert, update, delete on ${t} to bunyan_app;`,
  ])
    .concat('grant usage, select on all sequences in schema public to bunyan_app;')
    .join('\n');
}

/** Kept as a numbered step so the migration history of existing databases stays valid. The step has nothing left to do. */
const renameOrganization = `select 1;`;

/** A new role for the managers of departments. The role list is a check constraint, so it is replaced. */
const departmentManagerRole = `
alter table users drop constraint users_role_check;
alter table users add constraint users_role_check check (role in ('administrator','architect','contributor','department_manager','viewer','auditor'));
`;

/** A department has a primary and a secondary advisor, so a request is not stuck when one of them is on leave. */
const secondaryAdvisor = `
alter table departments add column secondary_advisor_id uuid references users(id);
`;

/** Tables of the budget, spending and licence modules (migration 10, which also enables their row-level security). */
const FINANCE_TABLES = ['department_budgets', 'request_allocations', 'project_expenses', 'licenses'] as const;

const financeAndLicenses = `
-- The annual budget of a department (departments.budget) repeats every fiscal year (1 January to 31 December).
-- A row here replaces it for one year, for example a larger budget next year.
create table department_budgets (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id),
  department_id uuid not null references departments(id) on delete cascade,
  fiscal_year int not null check (fiscal_year between 2000 and 2100),
  amount numeric(16,2) not null check (amount >= 0),
  unique (department_id, fiscal_year)
);

-- A request can run for several years: its amount is spread over fiscal years.
alter table project_requests add column years int not null default 1 check (years between 1 and 10);
alter table project_requests add column start_year int;
update project_requests set start_year = extract(year from created_at)::int;
alter table project_requests alter column start_year set not null;
alter table project_requests add column execution_status text not null default 'not_started' check (execution_status in ('not_started','in_progress','completed','cancelled'));

create table request_allocations (
  org_id uuid not null references orgs(id),
  request_id uuid not null references project_requests(id) on delete cascade,
  fiscal_year int not null,
  amount numeric(16,2) not null check (amount >= 0),
  primary key (request_id, fiscal_year)
);
insert into request_allocations(org_id, request_id, fiscal_year, amount) select org_id, id, start_year, amount from project_requests;

create table project_expenses (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id),
  request_id uuid not null references project_requests(id) on delete cascade,
  spent_on date not null,
  amount numeric(16,2) not null check (amount > 0),
  note text,
  created_by uuid,
  created_at timestamptz not null default clock_timestamp()
);
create index project_expenses_request_idx on project_expenses(request_id, spent_on);

-- Licences, subscriptions and serial keys of servers, applications and databases.
create table licenses (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id),
  department_id uuid references departments(id),
  name text not null,
  vendor text,
  kind text not null default 'license' check (kind in ('license','subscription','support','certificate','domain')),
  asset_type text not null default 'application' check (asset_type in ('server','application','database','other')),
  asset_object_id uuid references objects(id) on delete set null,
  key_encrypted text,
  key_hint text,
  seats int check (seats is null or seats >= 0),
  cost numeric(16,2) not null default 0 check (cost >= 0),
  billing_cycle text not null default 'yearly' check (billing_cycle in ('one_time','monthly','quarterly','yearly')),
  start_date date,
  expiry_date date,
  next_payment_date date,
  auto_renew boolean not null default false,
  notes text,
  expiry_alert_days int,
  payment_alert_days int,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index licenses_expiry_idx on licenses(expiry_date);
`;

function financeRlsSql(): string {
  return FINANCE_TABLES.flatMap((t) => [
    `alter table ${t} enable row level security;`,
    `create policy tenant_isolation on ${t} using (org_id = app_org()) with check (org_id = app_org());`,
    `grant select, insert, update, delete on ${t} to bunyan_app;`,
  ])
    .concat('grant usage, select on all sequences in schema public to bunyan_app;')
    .join('\n');
}

/** People, besides the manager, whom an administrator authorises to file and follow the requests of a department. */
const departmentDelegates = `
create table department_delegates (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id),
  department_id uuid not null references departments(id) on delete cascade,
  user_id uuid not null references users(id),
  created_at timestamptz not null default now(),
  unique (department_id, user_id)
);
create index department_delegates_user_idx on department_delegates(user_id);
alter table department_delegates enable row level security;
create policy tenant_isolation on department_delegates using (org_id = app_org()) with check (org_id = app_org());
grant select, insert, update, delete on department_delegates to bunyan_app;
`;

/** Checkpoints whose signature can no longer be verified are retired with a recorded reason; they stay listed. */
const checkpointRetirements = `
create table audit_checkpoint_retirements (
  checkpoint_id uuid primary key references audit_checkpoints(id),
  org_id uuid not null references orgs(id),
  reason text not null,
  retired_by uuid,
  retired_at timestamptz not null default now()
);
alter table audit_checkpoint_retirements enable row level security;
create policy tenant_isolation on audit_checkpoint_retirements using (org_id = app_org()) with check (org_id = app_org());
grant select, insert on audit_checkpoint_retirements to bunyan_app;
`;

/** The owner of an element is a reference to an organization unit of the repository, besides the name that is shown. */
const ownerReference = `
alter table objects add column owner_unit_id uuid references objects(id) on delete set null;
create index objects_owner_unit_idx on objects(owner_unit_id);
update objects o set owner_unit_id = (
  select u.id from objects u where u.type_key = 'organization_unit' and u.org_id = o.org_id
    and (u.name_ar = o.attributes->>'owner' or u.name = o.attributes->>'owner') order by u.created_at limit 1
) where coalesce(o.attributes->>'owner', '') <> '' and o.type_key <> 'organization_unit';
`;

/** A change set that waits for review too long is reminded and then escalated: when and how many times. */
const changeSetEscalation = `
alter table change_sets add column escalated_at timestamptz;
alter table change_sets add column escalation_count int not null default 0;
`;

const departmentOrgLink = `
alter table departments add column org_key text;
alter table departments add column sort_order int not null default 0;
alter table departments add column unit_kind text;
alter table departments add column org_object_id uuid references objects(id) on delete set null;
create unique index departments_org_key_uq on departments(org_id, org_key) where org_key is not null;
`;

const renameItDepartment = `
  update departments set name_ar = 'الإدارة العامة لتقنية المعلومات', name_en = 'General Department of Information Technology'
  where name_ar = 'وكالة التقنية' and name_en = 'Technology Agency';
`;


/** Architecture decision records (migration 14): the decision, its options and reasons, the elements it affects, approvals and history. */
const decisionRecords = `
create table decisions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id),
  number int not null,
  title text not null,
  context text not null default '',
  options jsonb not null default '[]'::jsonb,
  decision text not null default '',
  rationale text not null default '',
  consequences text not null default '',
  tradeoffs text not null default '',
  characteristics jsonb not null default '[]'::jsonb,
  structural boolean not null default false,
  criteria jsonb not null default '[]'::jsonb,
  adm_phase text,
  revisit_date date,
  status text not null default 'draft' check (status in ('draft','in_review','approved','implemented','verified','superseded','rejected')),
  superseded_by uuid references decisions(id),
  decision_reason text,
  revisit_alerted_at timestamptz,
  created_by uuid not null references users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  decided_at timestamptz,
  unique (org_id, number)
);
create index decisions_status_idx on decisions(org_id, status);
create index decisions_superseded_idx on decisions(superseded_by);

-- the elements a decision affects; an element with a decision cannot be deleted
create table decision_elements (
  org_id uuid not null references orgs(id),
  decision_id uuid not null references decisions(id) on delete cascade,
  object_id uuid not null references objects(id) on delete restrict,
  primary key (decision_id, object_id)
);
create index decision_elements_object_idx on decision_elements(object_id);

create table decision_approvals (
  org_id uuid not null references orgs(id),
  decision_id uuid not null references decisions(id) on delete cascade,
  user_id uuid not null references users(id),
  approved_at timestamptz not null default now(),
  comment text,
  primary key (decision_id, user_id)
);

create table decision_events (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id),
  decision_id uuid not null references decisions(id) on delete cascade,
  action text not null,
  from_state text,
  to_state text,
  actor_id uuid,
  actor_name text,
  note text,
  at timestamptz not null default clock_timestamp()
);
create index decision_events_decision_idx on decision_events(decision_id, at);

${['decisions', 'decision_elements', 'decision_approvals', 'decision_events']
  .map(
    (t) => `alter table ${t} enable row level security;
create policy tenant_isolation on ${t} using (org_id = app_org()) with check (org_id = app_org());
grant select, insert, update, delete on ${t} to bunyan_app;`,
  )
  .join('\n')}
`;

/** A narrative description of each department (migration 15): what it is, what it does and how it meets project requests. */
const departmentDescription = `
alter table departments add column description text not null default '';
-- a keyed fingerprint of the password in the users file, so the seed knows whether the file changed for an account nobody has used yet
alter table users add column seed_fp text;
`;

/** Which kinds of change the governance policy sends to review (migration 19). Existing policies keep reviewing every kind. */
const policyOperations = `
alter table governance_policy add column governed_ops jsonb not null default '["create_object","update_object","delete_object","create_relationship","delete_relationship"]'::jsonb;
`;

/** The physical layer folds into technology (migration 20): types, viewpoints and definition components follow. */
const foldPhysicalLayer = `
update object_types set layer = 'technology' where layer = 'physical';
update viewpoints set domain = 'technology' where domain = 'physical';
update definition_components set domain = 'technology' where domain = 'physical';
`;

/** Smart Create (migration 21): a proposal generated by the language model, reviewed item by item, then applied through one change set. */
/** Facts about the installation itself, not about an organization: the upload counter of the database shown in the footer. */
const appMeta = `
create table app_meta (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);
insert into app_meta(key, value) values ('db_version', '0');
grant select on app_meta to bunyan_app;
`;

const workflowVersions = `
alter table workflow_definitions add column version int not null default 1;
alter table workflow_definitions add column status text not null default 'published' check (status in ('draft','published','superseded'));
alter table workflow_definitions add column updated_by uuid;
alter table workflow_definitions add column updated_at timestamptz not null default now();
alter table workflow_definitions drop constraint workflow_definitions_pkey;
alter table workflow_definitions add primary key (org_id, key, version);
alter table change_sets add column workflow_version int;
update change_sets set workflow_version = 1;
`;

const smartCreate = `
create table smart_proposals (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id),
  number int not null,
  title text not null,
  description text not null,
  main_department_id uuid not null references departments(id),
  sub_department_ids jsonb not null default '[]'::jsonb,
  extra_departments jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft','submitted','applied','discarded')),
  items jsonb not null default '[]'::jsonb,
  notes jsonb not null default '[]'::jsonb,
  duplicates jsonb not null default '{}'::jsonb,
  model text,
  change_set_id uuid references change_sets(id),
  seq_map jsonb not null default '{}'::jsonb,
  diagram_id uuid,
  decision_ids jsonb not null default '[]'::jsonb,
  created_by uuid not null references users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  applied_at timestamptz,
  unique (org_id, number)
);
create index smart_proposals_status_idx on smart_proposals(org_id, status);
create index smart_proposals_cs_idx on smart_proposals(change_set_id);
alter table smart_proposals enable row level security;
create policy tenant_isolation on smart_proposals using (org_id = app_org()) with check (org_id = app_org());
grant select, insert, update, delete on smart_proposals to bunyan_app;
`;

/** A change set made from a diagram remembers the diagram, so that deleting the diagram can delete what was proposed through it. */
const changeSetDiagram = `
alter table change_sets add column diagram_id uuid;
create index change_sets_diagram_idx on change_sets(diagram_id) where diagram_id is not null;
`;

/**
 * Current-state inventory (حصر الوضع الراهن): a request from the enterprise architecture office to a department manager, the records the manager
 * enters (staging, not yet architecture), and the events of the request. What is approved is applied to the repository in one transaction.
 */
const serviceInventory = `
create table inventory_requests (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id),
  number int not null,
  template_type text not null check (template_type in ('DATA','EXPERIENCE','APPLICATION')),
  template_version int not null default 1,
  department_id uuid not null references departments(id),
  recipient_user_id uuid not null references users(id),
  created_by uuid not null references users(id),
  sent_by uuid references users(id),
  sent_at timestamptz,
  due_at timestamptz not null,
  instructions text,
  status text not null default 'DRAFT' check (status in ('DRAFT','SENT','IN_PROGRESS','UNDER_REVIEW','RETURNED','APPLIED')),
  submitted_at timestamptz,
  submit_count int not null default 0,
  reviewed_by uuid references users(id),
  applied_at timestamptz,
  no_items_reason text,
  return_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, number)
);
create index inventory_requests_status_idx on inventory_requests(org_id, status);
create index inventory_requests_recipient_idx on inventory_requests(recipient_user_id);
create index inventory_requests_department_idx on inventory_requests(department_id);

create table inventory_items (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id),
  request_id uuid not null references inventory_requests(id) on delete cascade,
  position int not null default 0,
  operation text not null check (operation in ('CREATE','LINK','UPDATE')),
  target_object_id uuid,
  base_version int,
  payload jsonb not null default '{}'::jsonb,
  applied_object_id uuid,
  applied_ids jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index inventory_items_request_idx on inventory_items(request_id);

create table inventory_events (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id),
  request_id uuid not null references inventory_requests(id) on delete cascade,
  actor_id uuid references users(id),
  action text not null,
  from_status text,
  to_status text,
  notes text,
  details jsonb not null default '{}'::jsonb,
  at timestamptz not null default now()
);
create index inventory_events_request_idx on inventory_events(request_id, at);

alter table inventory_requests enable row level security;
alter table inventory_items enable row level security;
alter table inventory_events enable row level security;
create policy tenant_isolation on inventory_requests using (org_id = app_org()) with check (org_id = app_org());
create policy tenant_isolation on inventory_items using (org_id = app_org()) with check (org_id = app_org());
create policy tenant_isolation on inventory_events using (org_id = app_org()) with check (org_id = app_org());
grant select, insert, update, delete on inventory_requests, inventory_items, inventory_events to bunyan_app;
`;

/** The review date of an inventory request: it shows on the roadmap in its year. */
const inventoryReviewDate = `
alter table inventory_requests add column review_at date;
create index inventory_requests_review_idx on inventory_requests(review_at) where review_at is not null;
`;

/** Every inventory request has a unique code written when it is created (INV-2026-0005); the number alone repeats across years of work. */
const inventoryCode = `
alter table inventory_requests add column code text;
update inventory_requests set code = 'INV-' || to_char(created_at, 'YYYY') || '-' || lpad(number::text, 4, '0');
alter table inventory_requests alter column code set not null;
create unique index inventory_requests_code_idx on inventory_requests(org_id, code);
`;

/** Counting the relationships of each relationship type (the metamodel pages) reads this column: an index keeps it quick as the repository grows. */
const relationshipTypeIndex = `
create index if not exists relationships_type_key_idx on relationships(type_key);
`;

/**
 * References that point at an element which is already gone: left by deletions made before the repository learnt to clean them.
 * The records of inventory requests (what an applied request created, the existing record a record links to) and the drawings.
 */
const cleanDanglingReferences = `
update inventory_items i set
  applied_ids = coalesce((select jsonb_agg(x) from jsonb_array_elements_text(i.applied_ids) x where exists (select 1 from objects o where o.id::text = x)), '[]'::jsonb),
  applied_object_id = case when i.applied_object_id is not null and exists (select 1 from objects o where o.id = i.applied_object_id) then i.applied_object_id else null end,
  target_object_id = case when i.target_object_id is not null and exists (select 1 from objects o where o.id = i.target_object_id) then i.target_object_id else null end
where i.applied_ids <> '[]'::jsonb or i.applied_object_id is not null or i.target_object_id is not null;
update inventory_events e set details = jsonb_set(e.details, '{createdObjects}', coalesce((select jsonb_agg(x) from jsonb_array_elements_text(e.details->'createdObjects') x where exists (select 1 from objects o where o.id::text = x)), '[]'::jsonb))
where e.action = 'applied' and e.details ? 'createdObjects';
update diagrams d set content = jsonb_set(jsonb_set(d.content, '{nodes}', coalesce((select jsonb_agg(n) from jsonb_array_elements(d.content->'nodes') n where exists (select 1 from objects o where o.id::text = n->>'objectId')), '[]'::jsonb)),
  '{edges}', coalesce((select jsonb_agg(e) from jsonb_array_elements(d.content->'edges') e where exists (select 1 from objects o where o.id::text = e->>'sourceId') and exists (select 1 from objects o where o.id::text = e->>'targetId')), '[]'::jsonb))
where jsonb_typeof(d.content->'nodes') = 'array' and jsonb_typeof(d.content->'edges') = 'array';
`;

/** The change log: one record, with a unique number, for every action that changes the system (written with the audit entry). */
const changeRecords = `
create table change_records (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id),
  number bigint generated always as identity,
  action text not null,
  title text not null,
  title_en text not null,
  status text not null check (status in ('applied','pending','failed','denied')),
  source text not null check (source in ('user','ai','import','questionnaire','system')),
  author_id uuid,
  author_name text,
  entity_type text,
  entity_id text,
  changes jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create unique index change_records_number_idx on change_records(number);
create index change_records_org_idx on change_records(org_id, created_at desc);
alter table change_records enable row level security;
create policy tenant_isolation on change_records using (org_id = app_org()) with check (org_id = app_org());
grant select, insert on change_records to bunyan_app;
grant usage, select on all sequences in schema public to bunyan_app;
`;

export const MIGRATIONS: Migration[] = [
  { version: 1, name: 'core_identity', sql: core },
  { version: 2, name: 'metamodel_repository', sql: metamodelRepo },
  { version: 3, name: 'governance_workflow', sql: governance },
  { version: 4, name: 'security_audit_backups', sql: security },
  { version: 5, name: 'row_level_security', sql: rlsSql() },
  { version: 6, name: 'departments_requests', sql: departments + departmentsRlsSql() },
  { version: 7, name: 'rename_demo_organization', sql: renameOrganization },
  { version: 8, name: 'department_manager_role', sql: departmentManagerRole },
  { version: 9, name: 'secondary_advisor', sql: secondaryAdvisor },
  { version: 10, name: 'budgets_spending_licenses', sql: financeAndLicenses + financeRlsSql() },
  { version: 11, name: 'department_delegates', sql: departmentDelegates },
  { version: 12, name: 'rename_it_department', sql: renameItDepartment },
  { version: 13, name: 'department_org_link', sql: departmentOrgLink },
  { version: 14, name: 'architecture_decisions', sql: decisionRecords },
  { version: 15, name: 'department_description', sql: departmentDescription },
  { version: 16, name: 'audit_checkpoint_retirements', sql: checkpointRetirements },
  { version: 17, name: 'owner_reference', sql: ownerReference },
  { version: 18, name: 'change_set_escalation', sql: changeSetEscalation },
  { version: 19, name: 'policy_operations', sql: policyOperations },
  { version: 20, name: 'fold_physical_layer', sql: foldPhysicalLayer },
  { version: 21, name: 'smart_create', sql: smartCreate },
  { version: 22, name: 'workflow_versions', sql: workflowVersions },
  { version: 23, name: 'app_meta', sql: appMeta },
  { version: 24, name: 'change_set_diagram', sql: changeSetDiagram },
  { version: 25, name: 'service_inventory', sql: serviceInventory },
  { version: 26, name: 'inventory_review_date', sql: inventoryReviewDate },
  { version: 27, name: 'inventory_code', sql: inventoryCode },
  { version: 28, name: 'relationship_type_index', sql: relationshipTypeIndex },
  { version: 29, name: 'clean_dangling_references', sql: cleanDanglingReferences },
  { version: 30, name: 'change_records', sql: changeRecords },
];
