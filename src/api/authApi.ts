import baseApi from './baseApi';

import { API_ENDPOINTS } from '../../config/endpoints';

import {
  LoginFormData,
  LoginResponse,
} from '../modules/auth/types/auth.types';

export const loginApi = (
  data: LoginFormData,
) => {
  return baseApi.post<LoginResponse>(
    API_ENDPOINTS.AUTH.LOGIN,
    data,
  );
};

export const logoutApi = (
  refreshToken: string,
) => {
  return baseApi.post(
    API_ENDPOINTS.AUTH.LOGOUT,
    {
      RefreshToken: refreshToken,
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