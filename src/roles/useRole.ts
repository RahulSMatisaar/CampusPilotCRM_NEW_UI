<<<<<<< HEAD
import { useMemo } from 'react';
import { useSelector } from 'react-redux';

import { resolveUserRole } from './resolveRole';
import { getTokenRoles } from './tokenRoles';
=======
import { useSelector } from 'react-redux';

import { resolveUserRole } from './resolveRole';
>>>>>>> 8c3b622e222c4f372ac9c3998a15a50fd2096063
import type { RoleKey } from './types';

export function useRole(): RoleKey {
  const user = useSelector((state: any) => state.auth.user);
<<<<<<< HEAD
  const accessToken = useSelector((state: any) => state.auth.accessToken);
  return useMemo(() => resolveUserRole(user, getTokenRoles(accessToken)), [user, accessToken]);
=======
  return resolveUserRole(user);
>>>>>>> 8c3b622e222c4f372ac9c3998a15a50fd2096063
}
