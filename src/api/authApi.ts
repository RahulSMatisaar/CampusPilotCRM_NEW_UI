import axios from 'axios';
import baseApi from './baseApi';
import { store } from '../store';
import { AuthSessionManager } from '../services/cache/authSession';

import { API_ENDPOINTS } from '../../config/endpoints';

import {
  LoginFormData,
  LoginResponse,
  RefreshTokenResponse,
} from '../modules/auth/types/auth.types';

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

export const getUserDetailsApi = (
  id: number | string,
  token?: string | null,
) => {
  const authToken =
    token ||
    store.getState().auth.accessToken ||
    AuthSessionManager.getStoredSession()?.accessToken ||
    null;

  return axios.get<{
    message: string;
    data: {
      id: number;
      fullName: string;
      email: string;
      mobileNumber?: string;
      roleName?: string;
      roleId?: number;
      [key: string]: any;
    };
  }>(API_ENDPOINTS.AUTH.USER_DETAILS(id), {
    headers: {
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    },
    timeout: 10000,
  });
};
