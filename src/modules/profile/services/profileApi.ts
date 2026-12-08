import axios from 'axios';
import { ENV } from '../../../../config/env';
import { store } from '../../../store';
import type { CounselorProfile } from '../types/profile.types';

const authConfig = () => ({
  headers: { Authorization: `Bearer ${store.getState().auth.accessToken}` },
});

export type UpdateContactPayload = {
  mobileNumber: string;
  emailId: string;
};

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

// Reporting manager profile: GET /ReportingManager/{id}. It has the same fields the
// profile screen already shows (name, mobile, email, institute, role type ...).
export async function getReportingManagerProfile(id: number | string): Promise<CounselorProfile> {
  const response = await axios.get(`${ENV.LEAD_API_URL}/ReportingManager/${id}`, authConfig());
  const body = response?.data;
  const root = body?.data && typeof body.data === 'object' ? body.data : body?.id !== undefined ? body : null;
  if (!root) {
    throw new Error('Profile data is unavailable');
  }
  return root as CounselorProfile;
}

// Counselor contact update: PUT /Counselor/{loginId}/profile (MobileNumber + EmailId only).
export async function updateCounselorContact(
  loginId: number | string,
  payload: UpdateContactPayload,
): Promise<void> {
  await axios.put(
    `${ENV.LEAD_API_URL}/Counselor/${loginId}/profile`,
    {
      mobileNumber: payload.mobileNumber.trim(),
      emailId: payload.emailId.trim(),
    },
    authConfig(),
  );
}

// Reporting manager contact update: PUT /ReportingManager/{loginId} (MobileNumber + EmailId).
export async function updateReportingManagerContact(
  loginId: number | string,
  payload: UpdateContactPayload,
): Promise<void> {
  await axios.put(
    `${ENV.LEAD_API_URL}/ReportingManager/${loginId}`,
    {
      mobileNumber: payload.mobileNumber.trim(),
      emailId: payload.emailId.trim(),
    },
    authConfig(),
  );
}

type CounselorDirectoryItem = {
  loginId?: number | string;
  personId?: number | string;
  id?: number | string;
  capacity?: number | string | null;
};

/** Fetches the counselor directory and returns capacity for the exact signed-in counselor. */
export async function getCounselorCapacity(...counselorIds: Array<number | string>): Promise<number | string | null> {
  const response = await axios.get(`${ENV.LEAD_API_URL}/Counselor/counselors`, {
    params: { PageNumber: 1, PageSize: 100 },
    ...authConfig(),
  });
  const body = response?.data;
  const candidates = [body?.data?.data, body?.data?.items, body?.data, body?.items];
  const items = candidates.find(Array.isArray) ?? [];
  const idSet = new Set(counselorIds.filter(id => id !== null && id !== undefined).map(String));
  const target = items.find((item: CounselorDirectoryItem) =>
    [item.loginId, item.personId, item.id].some(id => id !== null && id !== undefined && idSet.has(String(id))),
  );
  return target?.capacity ?? null;
}
