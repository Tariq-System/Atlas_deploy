export const ROLES = ['administrator', 'architect', 'contributor', 'department_manager', 'viewer', 'auditor'] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_NAMES: Record<Role, { en: string; ar: string }> = {
  administrator: { en: 'Administrator', ar: 'مسؤول النظام' },
  architect: { en: 'Architect', ar: 'مهندس البنية المؤسسية' },
  contributor: { en: 'Contributor', ar: 'مساهم' },
  department_manager: { en: 'Department manager', ar: 'مدير إدارة' },
  viewer: { en: 'Viewer (read only)', ar: 'قارئ' },
  auditor: { en: 'Auditor', ar: 'مدقق' },
};

export const PERMISSIONS = [
  'repo.read',
  'repo.write',
  'metamodel.manage',
  'diagram.write',
  'policy.manage',
  'changeset.create',
  'changeset.review',
  'workflow.manage',
  'task.write',
  'task.assign',
  'questionnaire.manage',
  'questionnaire.respond',
  'audit.read',
  'users.manage',
  'backups.manage',
  'sso.manage',
  'isolation.view',
  'dept.manage',
  'dept.request',
  'dept.advise',
  'dept.view',
  'decision.write',
  'inventory.manage',
  'inventory.review',
  'inventory.fill',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const READ_ALL: Permission[] = ['repo.read', 'dept.view'];

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  administrator: [
    ...READ_ALL,
    'repo.write',
    'metamodel.manage',
    'diagram.write',
    'policy.manage',
    'changeset.create',
    'changeset.review',
    'workflow.manage',
    'task.write',
    'task.assign',
    'questionnaire.manage',
    'questionnaire.respond',
    'audit.read',
    'users.manage',
    'backups.manage',
    'sso.manage',
    'isolation.view',
    'dept.manage',
    'decision.write',
    'inventory.manage',
    'inventory.review',
  ],
  architect: [
    ...READ_ALL,
    'repo.write',
    'metamodel.manage',
    'diagram.write',
    'changeset.create',
    'changeset.review',
    'task.write',
    'task.assign',
    'questionnaire.manage',
    'questionnaire.respond',
    'dept.advise',
    'decision.write',
    'inventory.manage',
    'inventory.review',
  ],
  contributor: [...READ_ALL, 'repo.write', 'diagram.write', 'changeset.create', 'decision.write', 'task.write', 'questionnaire.respond', 'dept.request', 'inventory.fill'],
  // a department manager sees only what belongs to the department he or she manages: no repository, diagrams, governance or
  // other departments (the department services scope every answer to the manager's own departments)
  department_manager: ['dept.view', 'dept.request', 'inventory.fill'],
  viewer: [...READ_ALL],
  auditor: [...READ_ALL, 'audit.read', 'isolation.view'],
};

export function can(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

/** Map the role text used in the users spreadsheet to a platform role. */
export function parseRole(text: string): Role {
  const first = text.trim().split(/[\s(]/)[0].toLowerCase();
  const found = ROLES.find((r) => r === first);
  if (!found) throw new Error(`Unknown role "${text}"`);
  return found;
}
