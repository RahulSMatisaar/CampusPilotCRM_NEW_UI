
import { parseJwtPayload } from '../services/cache/authSession';

/**
 * Role names carried by the access token (the server's own view of the user).
 * The claim is usually named ".../identity/claims/role", and can hold one name or a list.
 */
export function getTokenRoles(token?: string | null): string[] {
  if (!token) return [];

  const payload = parseJwtPayload(token);
  if (!payload) return [];

  const values: string[] = [];

  Object.keys(payload).forEach((key) => {
    const name = key.toLowerCase();

    if (
      name === 'role' ||
      name === 'roles' ||
      name.endsWith('/role') ||
      name.endsWith('/roles')
    ) {
      const claim = payload[key];

      (Array.isArray(claim) ? claim : [claim]).forEach((item) => {
        if (typeof item === 'string' && item.trim()) {
          values.push(item.trim());
        }
      });
    }
  });

  return values;
}
