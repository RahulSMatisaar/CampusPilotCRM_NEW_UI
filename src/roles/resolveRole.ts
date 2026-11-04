import type { RoleKey } from './types';

/*
 * Maps the role names returned by the login API (user.roles) to the
 * three navigation setups in this app.
 *
 * Role names are used ONLY to pick the navigation. Anything smaller
 * (a button, a label) should use a permission check: see utils/permissions.ts.
 *
 * TODO: replace/extend these aliases with the exact role names your
 * backend returns. Anything not listed falls back to the counselor,
 * which is how the app behaves today.
 */
const ROLE_ALIASES: Record<Exclude<RoleKey, 'counselor'>, string[]> = {
  admin: ['admin', 'administrator', 'super admin', 'superadmin', 'tenant admin'],
  'reporting-manager': ['reporting manager', 'reportingmanager', 'manager'],
};

const normalize = (value: string) =>
  value.trim().toLowerCase().replace(/[\s_-]+/g, ' ');

export function resolveRole(roles?: string[] | null): RoleKey {
  const names = (roles ?? []).map(normalize);

  // If a user has several roles, the highest one wins.
  if (names.some((n) => ROLE_ALIASES.admin.includes(n))) {
    return 'admin';
  }
  if (names.some((n) => ROLE_ALIASES['reporting-manager'].includes(n))) {
    return 'reporting-manager';
  }
  return 'counselor';
}
