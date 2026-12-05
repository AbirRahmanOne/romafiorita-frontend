import { useMe } from './hooks';
import type { Role } from './api';

export type { Role };

/** Florist and Rider never see payments/settings (prompt §6.9). The API enforces it too. */
export const canSeeMoney = (role: Role | undefined) => role === 'OWNER' || role === 'MANAGER';

/** The signed-in staff member's role (undefined while loading). */
export function useRole(): Role | undefined {
  return useMe().data?.role;
}
