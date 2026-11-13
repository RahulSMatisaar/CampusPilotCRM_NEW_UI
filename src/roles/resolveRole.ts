import type { RoleKey } from './types';

/*
 * Maps the role names returned by the login API (user.roles) to the
 * navigation setups in this app.
 *
 * Role names are used ONLY to pick the navigation. Anything smaller
 * (a button, a label) should use a permission check: see utils/permissions.ts.
 *
 * Matching is forgiving: case, spaces, "_" and "-" are ignored, so
 * "Counselor", "counsellor", "COUNSELLOR" are all the same role, and
 * "Reporting Manager", "reporting_manager", "RM" are all the same role.
 *
 * Super Admin is not supported in the mobile app yet. A user who only
 * has that role falls back to the counselor app.
 */

// Lowercase and drop everything that is not a letter or digit.
const squash = (value: string) =>
  String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

// counselor / counsellor / counselors ... (one or two "l", "or" or "er")
const isCounselor = (key: string) => /^counsel+[oe]rs?$/.test(key);

const isReportingManager = (key: string) =>
  key === 'rm' ||
  key === 'manager' ||
  key === 'reportingmanager' ||
  key === 'reportingmanagers';

const isAdmin = (key: string) =>
  key === 'admin' || key === 'administrator' || key === 'tenantadmin';

export function resolveRole(roles?: string[] | null): RoleKey {
  const keys = (roles ?? []).map(squash);

  // If a user has several roles, the highest one wins.
  if (keys.some(isAdmin)) {
    return 'admin';
  }
  if (keys.some(isReportingManager)) {
    return 'reporting-manager';
  }
  if (keys.some(isCounselor)) {
    return 'counselor';
  }
  // Unknown or missing role: same behaviour as today (counselor app).
  return 'counselor';
}
