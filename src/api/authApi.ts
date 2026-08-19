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

export const forgotPasswordApi = (
  data: {
    username: string;
  },
) => {
  return baseApi.post(
    API_ENDPOINTS.AUTH.FORGOT_PASSWORD,
    data,
  );
};

export const verifyOtpApi = (
  data: {
    email: string;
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
    email: string;
    newPassword: string;
    confirmPassword: string;
  },
) => {
  return baseApi.post(
    API_ENDPOINTS.AUTH.RESET_PASSWORD,
    data,
  );
};