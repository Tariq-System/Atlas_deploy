export const ROLES = ['administrator', 'architect', 'contributor', 'viewer', 'auditor'] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_NAMES: Record<Role, { en: string; ar: string }> = {
  administrator: { en: 'Administrator', ar: 'مسؤول النظام' },
  architect: { en: 'Architect', ar: 'مهندس البنية المؤسسية' },
  contributor: { en: 'Contributor', ar: 'مساهم' },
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
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const READ_ALL: Permission[] = ['repo.read'];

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
  ],
  contributor: [...READ_ALL, 'repo.write', 'diagram.write', 'changeset.create', 'task.write', 'questionnaire.respond'],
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
