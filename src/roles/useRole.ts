import { useSelector } from 'react-redux';

import { resolveUserRole } from './resolveRole';
import type { RoleKey } from './types';

export function useRole(): RoleKey {
  const user = useSelector((state: any) => state.auth.user);
  return resolveUserRole(user);
}
