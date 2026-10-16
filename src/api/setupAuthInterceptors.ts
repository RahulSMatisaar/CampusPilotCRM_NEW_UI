// src/api/setupAuthInterceptors.ts

import axios from 'axios';
import baseApi from './baseApi';
import { store } from '../store';
import { logout } from '../store/slices/authSlice';
import { showToast } from '../components/Toast';

let isInterceptorSetUp = false;

const isAuthEndpoint = (url?: string): boolean => {
  if (!url) return false;
  return (
    url.includes('/Auth/login') ||
    url.includes('/Auth/forgot-password') ||
    url.includes('/Auth/send-otp') ||
    url.includes('/Auth/verify-otp') ||
    url.includes('/Auth/reset-password')
  );
};

const handle401Error = (error: any) => {
  if (error?.response?.status === 401) {
    const url = error.config?.url;
    if (!isAuthEndpoint(url) && store.getState().auth.isAuthenticated) {
      console.warn('🔒 [AuthInterceptor] 401 Unauthorized received. JWT session has expired on server.');
      store.dispatch(logout());
      showToast('Your session has expired. Please log in again.');
    }
  }
  return Promise.reject(error);
};

export function setupAuthInterceptors(): void {
  if (isInterceptorSetUp) return;
  isInterceptorSetUp = true;

  // Intercept default axios instance (used by leadApi and others)
  axios.interceptors.response.use(
    (response) => response,
    handle401Error,
  );

  // Intercept baseApi instance (used by authApi and others)
  baseApi.interceptors.response.use(
    (response) => response,
    handle401Error,
  );
}
