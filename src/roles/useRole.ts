import { useMemo } from 'react';
import { useSelector } from 'react-redux';

import { resolveUserRole } from './resolveRole';
import { getTokenRoles } from './tokenRoles';
import type { RoleKey } from './types';

export function useRole(): RoleKey {
  const user = useSelector((state: any) => state.auth.user);
  const accessToken = useSelector((state: any) => state.auth.accessToken);

  return useMemo(
    () => resolveUserRole(user, getTokenRoles(accessToken)),
    [user, accessToken]
  );
}