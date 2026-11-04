import { useSelector } from 'react-redux';

import { resolveRole } from './resolveRole';
import type { RoleKey } from './types';

export function useRole(): RoleKey {
  const roles = useSelector((state: any) => state.auth.user?.roles);
  return resolveRole(roles);
}
