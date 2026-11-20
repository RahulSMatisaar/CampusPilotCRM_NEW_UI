import { useCallback } from 'react';
import { useSelector } from 'react-redux';

/*
 * Permission check for shared screens, e.g.
 *
 *   const can = useCan();
 *   {can('assign_lead') && <AssignButton lead={lead} />}
 *
 * This only decides what the UI shows. The backend is what actually
 * protects the data.
 *
 * TODO: use the exact permission strings your login API returns
 * (user.permissions). 'assign_lead' above is only an example.
 */
const normalize = (value: string) => value.trim().toLowerCase();

export function can(
  permissions: string[] | undefined | null,
  permission: string,
): boolean {
  const wanted = normalize(permission);
  return (permissions ?? []).some((p) => normalize(p) === wanted);
}

export function useCan() {
  const permissions = useSelector(
    (state: any) => state.auth.user?.permissions as string[] | undefined,
  );
  return useCallback(
    (permission: string) => can(permissions, permission),
    [permissions],
  );
}
