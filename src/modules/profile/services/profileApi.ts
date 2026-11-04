import axios from 'axios';
import { ENV } from '../../../../config/env';
import { store } from '../../../store';
import type { CounselorProfile } from '../types/profile.types';

const authConfig = () => ({
  headers: { Authorization: `Bearer ${store.getState().auth.accessToken}` },
});

// The id in the URL is the logged-in user's loginId (kept in one place so it is easy to change).
export async function getCounselorProfile(id: number | string): Promise<CounselorProfile> {
  const response = await axios.get(`${ENV.LEAD_API_URL}/Counselor/${id}`, authConfig());
  // Expected shape: { success, data: { id, firstName, ... } }
  const body = response?.data;
  const root = body?.data && typeof body.data === 'object' ? body.data : body?.id !== undefined ? body : null;
  if (!root) {
    throw new Error('Profile data is unavailable');
  }
  return root as CounselorProfile;
}
