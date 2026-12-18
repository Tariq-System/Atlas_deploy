'use client';
import { Field } from './ui';
import { useI18n } from '@/i18n';

export type UserSort = 'name' | 'lastLoginDesc' | 'lastLoginAsc' | 'role';
export interface UserFilter {
  q: string;
  role: string;
  status: string;
  sort: UserSort;
}
export const EMPTY_USER_FILTER: UserFilter = { q: '', role: '', status: '', sort: 'name' };

/** The order in which roles are listed when users are sorted by role: the most powerful first. */
const ROLE_ORDER = ['administrator', 'architect', 'department_manager', 'contributor', 'auditor', 'viewer'];

/** Filter and sort the users of the list. Nobody is hidden for good: this only changes what is on the screen. */
export function applyUserFilter<T extends { name: string; username: string; role: string; status: string; locked?: boolean; retired?: boolean; lastLoginAt?: string | null }>(rows: T[], f: UserFilter): T[] {
  const q = f.q.trim().toLowerCase();
  const out = rows.filter((u) => {
    // retired position accounts are listed only when "retired" is chosen
    if (f.status === 'retired' ? !u.retired : u.retired) return false;
    if (f.role && u.role !== f.role) return false;
    if (f.status === 'retired') {
      /* nothing more to check */
    } else if (f.status === 'locked' ? !u.locked : f.status && u.status !== f.status) return false;
    if (f.status === 'active' && u.locked) return false;
    if (q && !`${u.name} ${u.username}`.toLowerCase().includes(q)) return false;
    return true;
  });
  const time = (u: T) => (u.lastLoginAt ? Date.parse(u.lastLoginAt) : null);
  const byName = (a: T, b: T) => a.name.localeCompare(b.name);
  return out.sort((a, b) => {
    if (f.sort === 'role') return ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role) || byName(a, b);
    if (f.sort === 'lastLoginDesc' || f.sort === 'lastLoginAsc') {
      const x = time(a);
      const y = time(b);
      if (x === null && y === null) return byName(a, b);
      if (x === null) return 1; // people who never signed in go last, in both directions
      if (y === null) return -1;
      return (f.sort === 'lastLoginDesc' ? y - x : x - y) || byName(a, b);
    }
    return byName(a, b);
  });
}

export function UsersToolbar({ value, onChange, shown, total, roles }: { value: UserFilter; onChange: (v: UserFilter) => void; shown: number; total: number; roles: string[] }) {
  const { t, fmtNumber } = useI18n();
  const set = (patch: Partial<UserFilter>) => onChange({ ...value, ...patch });
  return (
    <div className="bunyan-surface users-toolbar" role="search" aria-label={t('users.filterTitle')}>
      <div className="form-grid">
        <Field label={t('users.search')}>
          {(id: string) => <input id={id} className="field" type="search" value={value.q} maxLength={120} onChange={(e) => set({ q: e.target.value })} />}
        </Field>
        <Field label={t('sec.role')}>
          {(id: string) => (
            <select id={id} className="field" value={value.role} onChange={(e) => set({ role: e.target.value })}>
              <option value="">{t('users.allRoles')}</option>
              {roles.map((r) => (
                <option key={r} value={r}>
                  {t(`role.${r}`)}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label={t('users.state')}>
          {(id: string) => (
            <select id={id} className="field" value={value.status} onChange={(e) => set({ status: e.target.value })}>
              <option value="">{t('users.allStatus')}</option>
              <option value="active">{t('users.active')}</option>
              <option value="disabled">{t('users.disabled')}</option>
              <option value="locked">{t('users.locked')}</option>
              <option value="retired">{t('users.retiredState')}</option>
            </select>
          )}
        </Field>
        <Field label={t('users.sortBy')}>
          {(id: string) => (
            <select id={id} className="field" value={value.sort} onChange={(e) => set({ sort: e.target.value as UserSort })}>
              <option value="name">{t('users.sort.name')}</option>
              <option value="lastLoginDesc">{t('users.sort.lastLoginDesc')}</option>
              <option value="lastLoginAsc">{t('users.sort.lastLoginAsc')}</option>
              <option value="role">{t('users.sort.role')}</option>
            </select>
          )}
        </Field>
      </div>
      <p className="small muted" role="status" style={{ margin: '8px 0 0' }}>
        {t('users.shown', { n: fmtNumber(shown), total: fmtNumber(total) })}
      </p>
    </div>
  );
}
