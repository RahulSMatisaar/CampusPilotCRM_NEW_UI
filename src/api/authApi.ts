import axios from 'axios';
import baseApi from './baseApi';
import { store } from '../store';
import { AuthSessionManager } from '../services/cache/authSession';

import { API_ENDPOINTS } from '../../config/endpoints';
import { ENV } from '../../config/env';

import {
  LoginFormData,
  LoginResponse,
  RefreshTokenResponse,
} from '../modules/auth/types/auth.types';


export interface AdminUserDetails {
  id: number;
  firstName?: string | null;
  middleName?: string | null;
  lastName?: string | null;
  fullName?: string | null;
  email?: string | null;
  mobileNumber?: string | null;
  avatarUrl?: string | null;
  designation?: string | null;
  roleId?: number | null;
  roleName?: string | null;
  roleCode?: string | null;
  organizationId?: number | null;
  organizationName?: string | null;
  campusName?: string | null;
  reportingToUserId?: number | null;
  reportingToName?: string | null;
  reportingToEmail?: string | null;
  cityName?: string | null;
  districtName?: string | null;
  talukaName?: string | null;
  stateName?: string | null;
  pincode?: string | number | null;
}
interface AdminUserListItem {
  id?: number;
  personId?: number | null;
  email?: string | null;
  fullName?: string | null;
  roleName?: string | null;
}
export async function getAdminPersonId(loginId: number | string, email?: string | null): Promise<number> {
  const response = await axios.get(`${ENV.AUTH_API_URL}/Users`, {
    // The web sends every spelling of the paging names, so do the same.
    params: { Page: 1, page: 1, PageNumber: 1, pageNumber: 1, PageSize: 100, pageSize: 100 },
    headers: { Authorization: `Bearer ${store.getState().auth.accessToken}` },
  });
  const body = response?.data;
  const candidates = [body?.data, body?.items, body?.data?.data, body?.data?.items];
  const users: AdminUserListItem[] = candidates.find(Array.isArray) ?? [];
  const normalizedEmail = String(email ?? '').trim().toLowerCase();
  const match = (normalizedEmail
    ? users.find(item => String(item.email ?? '').trim().toLowerCase() === normalizedEmail)
    : undefined) ?? users.find(item => item.id !== undefined && String(item.id) === String(loginId));
  const personId = Number(match?.personId ?? match?.id);
  if (!Number.isFinite(personId) || personId <= 0) {
    throw new Error('Could not find the signed-in Admin in the Users list');
  }
  return personId;
}
export async function getAdminUserDetails(id: number | string): Promise<AdminUserDetails> {
  const response = await axios.get(API_ENDPOINTS.AUTH.USER_DETAILS(encodeURIComponent(String(id))), {
    headers: { Authorization: `Bearer ${store.getState().auth.accessToken}` },
  });
  const body = response?.data;
  const profile = body?.data && typeof body.data === 'object' ? body.data : body;
  if (!profile || profile.id === undefined || profile.id === null) {
    throw new Error(body?.message ?? 'Admin profile data is unavailable');
  }
  return profile as AdminUserDetails;
}

/**
 * Loads the signed-in admin's profile.
 * The login response already has the person id, so it is used directly
 * (GET /Users/details/{id}). Only if that fails is the Users list searched.
 */
export async function getAdminProfileDetails(
  loginId: number | string,
  personId?: number | string | null,
  email?: string | null,
): Promise<AdminUserDetails> {
  const firstId = personId ?? loginId;
  try {
    return await getAdminUserDetails(firstId);
  } catch (firstError) {
    const lookedUpId = await getAdminPersonId(loginId, email);
    if (String(lookedUpId) === String(firstId)) {
      throw firstError;
    }
    return getAdminUserDetails(lookedUpId);
  }
}

export const loginApi = (
  data: LoginFormData,
) => {
  return baseApi.post<LoginResponse>(
    API_ENDPOINTS.AUTH.LOGIN,
    data,
  );
};

export const refreshTokenApi = (
  refreshToken: string,
  accessToken?: string | null,
) => {
  const token =
    accessToken ||
    store.getState().auth.accessToken ||
    AuthSessionManager.getStoredSession()?.accessToken ||
    null;

  const requestBody: Record<string, any> = {
    refreshToken,
    RefreshToken: refreshToken,
  };

  if (token) {
    requestBody.accessToken = token;
    requestBody.AccessToken = token;
    requestBody.token = token;
    requestBody.Token = token;
  }

  return axios.post<RefreshTokenResponse>(
    API_ENDPOINTS.AUTH.REFRESH_TOKEN,
    requestBody,
    {
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      timeout: 15000,
    },
  );
};

export const logoutApi = (
  refreshToken: string,
) => {
  return baseApi.post(
    API_ENDPOINTS.AUTH.LOGOUT,
    {
      RefreshToken: refreshToken,
      refreshToken,
    },
  );
};

export const forgotPasswordApi = (
  data: {
    Username: string;
  },
) => {
  return baseApi.post(
    API_ENDPOINTS.AUTH.FORGOT_PASSWORD,
    data,
  );
};

export const verifyOtpApi = (
  data: {
    Username: string;
    otp: string;
  },
) => {
  return baseApi.post(
    API_ENDPOINTS.AUTH.VERIFY_OTP,
    data,
  );
};

export const resetPasswordApi = (
  data: {
    Username: string;
    newPassword: string;
    confirmPassword: string;
  },
) => {
  return baseApi.post(
    API_ENDPOINTS.AUTH.RESET_PASSWORD,
    data,
  );
};
