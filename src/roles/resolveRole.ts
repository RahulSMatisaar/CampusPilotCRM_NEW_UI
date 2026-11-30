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

// Highest role found in one list of role names (admin > reporting manager > counsellor), or null.
const findRole = (values?: string[] | null): RoleKey | null => {
  const keys = (Array.isArray(values) ? values : []).map(squash);

  if (keys.some(isAdmin)) return 'admin';
  if (keys.some(isReportingManager)) return 'reporting-manager';
  if (keys.some(isCounselor)) return 'counselor';
  return null;
};

export function resolveRole(roles?: string[] | null): RoleKey {
  // Unknown or missing role: counselor app.
  return findRole(roles) ?? 'counselor';
}

/** The role fields the login response can carry. */
export interface RoleSource {
  roles?: string[] | null;
  roleNames?: string[] | null;
  systemRoles?: string[] | null;
  userTypes?: string[] | null;
}

/** Role from the login response only (null when nothing is recognised). */
function findUserRole(user?: RoleSource | null): RoleKey | null {
  const lists = [user?.roles, user?.roleNames, user?.systemRoles, user?.userTypes];
  for (const list of lists) {
    const found = findRole(list);
    if (found) return found;
  }
  return null;
}

/**
 * The role is checked in two places and both are used:
 *  1. the login response: roles, then roleNames, systemRoles, userTypes (first recognised field wins);
 *  2. the role claim inside the access token (tokenRoles).
 * - Both agree: that role.
 * - Only one of them is recognised: that one.
 * - They disagree: the token wins, because it is what the server itself enforces.
 * - Nothing recognised anywhere: counselor.
 */
export function resolveUserRole(user?: RoleSource | null, tokenRoles?: string[] | null): RoleKey {
  const fromResponse = findUserRole(user);
  const fromToken = findRole(tokenRoles);

  if (fromResponse && fromToken && fromResponse !== fromToken) {
    console.warn(`[roles] Login response says "${fromResponse}" but the token says "${fromToken}". Using the token.`);
    return fromToken;
  }
  return fromToken ?? fromResponse ?? 'counselor';
}
