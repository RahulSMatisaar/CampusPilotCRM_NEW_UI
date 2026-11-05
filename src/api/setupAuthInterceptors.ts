// src/api/setupAuthInterceptors.ts

import axios, { InternalAxiosRequestConfig } from 'axios';
import baseApi from './baseApi';
import { store } from '../store';
import { logout, tokenRefreshed } from '../store/slices/authSlice';
import { AuthSessionManager, isRefreshTokenExpired } from '../services/cache/authSession';
import { refreshTokenApi } from './authApi';
import { showToast } from '../components/Toast';

let isInterceptorSetUp = false;
let isRefreshing = false;
let refreshPromise: Promise<string> | null = null;

interface QueueItem {
  resolve: (token: string) => void;
  reject: (error: any) => void;
}
let failedQueue: QueueItem[] = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((promise) => {
    if (error) {
      promise.reject(error);
    } else if (token) {
      promise.resolve(token);
    }
  });
  failedQueue = [];
};

export const isAuthEndpoint = (url?: string): boolean => {
  if (!url) return false;
  return (
    url.includes('/Auth/login') ||
    url.includes('/Auth/refresh-token') ||
    url.includes('/Auth/logout') ||
    url.includes('/Auth/forgot-password') ||
    url.includes('/Auth/send-otp') ||
    url.includes('/Auth/verify-otp') ||
    url.includes('/Auth/reset-password')
  );
};

/**
 * Handles clearing session, state, and cache when authentication is completely unrecoverable.
 */
export const handleSessionExpired = (
  message: string = 'Your session has expired. Please log in again.',
) => {
  console.warn('🔒 [AuthInterceptor] Session expired. Logging out and clearing cache.');
  store.dispatch(logout());
  showToast(message);
};

/**
 * Executes a token refresh with full concurrency protection.
 * If multiple callers invoke this simultaneously, only one network request is made.
 * Guaranteed 7-day session lifecycle with resilience against network glitches.
 */
export async function refreshAuthSession(): Promise<string> {
  // If a refresh is already in-flight, return the existing promise
  if (isRefreshing && refreshPromise) {
    return refreshPromise;
  }

  const state = store.getState().auth;
  const storedSession = AuthSessionManager.getStoredSession();
  const currentRefreshToken =
    state.refreshToken ||
    storedSession?.refreshToken ||
    (storedSession?.user as any)?.refreshToken ||
    (storedSession?.user as any)?.RefreshToken;

  const currentAccessToken =
    state.accessToken ||
    storedSession?.accessToken;

  const refreshTokenExpiry =
    state.user?.refreshTokenExpiry ||
    (state.user as any)?.RefreshTokenExpiry ||
    storedSession?.user?.refreshTokenExpiry ||
    (storedSession?.user as any)?.RefreshTokenExpiry;

  const savedAt = storedSession?.savedAt;

  if (!currentRefreshToken) {
    console.warn('🔒 [AuthInterceptor] No refresh token available. Logging out.');
    handleSessionExpired();
    return Promise.reject(new Error('No refresh token available.'));
  }

  if (isRefreshTokenExpired(currentRefreshToken, refreshTokenExpiry, savedAt)) {
    console.warn('🔒 [AuthInterceptor] Refresh token has exceeded the 7-day lifetime.');
    handleSessionExpired();
    return Promise.reject(new Error('Refresh token has expired (7 days).'));
  }

  isRefreshing = true;

  refreshPromise = (async () => {
    try {
      console.log('🔄 [AuthInterceptor] Refreshing token with API...');
      const response = await refreshTokenApi(currentRefreshToken, currentAccessToken);

      const rawData: any = response.data;
      const payload: any = rawData?.data || rawData || {};

      const newAccessToken: string | undefined =
        payload?.accessToken ||
        payload?.AccessToken ||
        payload?.token ||
        payload?.Token ||
        rawData?.accessToken ||
        rawData?.AccessToken ||
        rawData?.token ||
        rawData?.Token;

      const newRefreshToken: string =
        payload?.refreshToken ||
        payload?.RefreshToken ||
        rawData?.refreshToken ||
        rawData?.RefreshToken ||
        currentRefreshToken;

      const newAccessTokenExpiry: string | undefined =
        payload?.accessTokenExpiry ||
        payload?.AccessTokenExpiry ||
        rawData?.accessTokenExpiry ||
        rawData?.AccessTokenExpiry;

      const newRefreshTokenExpiry: string | undefined =
        payload?.refreshTokenExpiry ||
        payload?.RefreshTokenExpiry ||
        rawData?.refreshTokenExpiry ||
        rawData?.RefreshTokenExpiry;

      if (!newAccessToken) {
        throw new Error('Refresh token response did not include a valid access token.');
      }

      console.log('✅ [AuthInterceptor] Access token refreshed successfully.');

      // Update Redux state and MMKV cache
      store.dispatch(
        tokenRefreshed({
          accessToken: newAccessToken,
          refreshToken: newRefreshToken,
          accessTokenExpiry: newAccessTokenExpiry,
          refreshTokenExpiry: newRefreshTokenExpiry,
          user: payload,
        }),
      );

      // Unblock all queued requests waiting for new token
      processQueue(null, newAccessToken);

      return newAccessToken;
    } catch (error: any) {
      console.warn('❌ [AuthInterceptor] Failed to refresh token:', error?.response?.data || error.message);
      processQueue(error, null);

      const status = error?.response?.status;
      const errorMsg = String(
        error?.response?.data?.message ||
        error?.response?.data?.error ||
        error?.message ||
        '',
      ).toLowerCase();

      const isExplicitAuthRejection =
        status === 401 ||
        status === 403 ||
        (status === 400 &&
          (errorMsg.includes('token') ||
           errorMsg.includes('expired') ||
           errorMsg.includes('invalid')));

      // ONLY log out if the backend server explicitly rejected the credentials.
      // NEVER log out on temporary network issues, timeouts, or 5xx errors!
      if (isExplicitAuthRejection) {
        console.warn('🔒 [AuthInterceptor] Refresh token was rejected by server. Logging out.');
        handleSessionExpired('Your session has expired. Please log in again.');
      } else {
        console.warn('⚠️ [AuthInterceptor] Transient network/server error during refresh. Retaining 7-day session.');
      }

      throw error;
    } finally {
      isRefreshing = false;
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

const executeRequest = (requestConfig: any) => {
  return requestConfig.baseURL ? baseApi.request(requestConfig) : axios.request(requestConfig);
};

const handle401Error = async (error: any) => {
  const originalRequest = error?.config;

  // If not a 401 error or no config available, pass through
  if (error?.response?.status !== 401 || !originalRequest) {
    return Promise.reject(error);
  }

  const url = originalRequest.url;

  // If this is an auth endpoint, reject immediately without refreshing
  if (isAuthEndpoint(url)) {
    return Promise.reject(error);
  }

  // If this request was already retried with a new token and still failed, do not loop
  if (originalRequest._retry) {
    return Promise.reject(error);
  }

  // If user is not logged in according to state and cache, pass error through
  const isAuthenticated =
    store.getState().auth.isAuthenticated || AuthSessionManager.hasValidSession();
  if (!isAuthenticated) {
    return Promise.reject(error);
  }

  // If a refresh is already in-flight, enqueue this request until the token arrives
  if (isRefreshing) {
    return new Promise<string>((resolve, reject) => {
      failedQueue.push({ resolve, reject });
    })
      .then((token) => {
        if (originalRequest.headers?.set) {
          originalRequest.headers.set('Authorization', `Bearer ${token}`);
        } else {
          originalRequest.headers = originalRequest.headers || {};
          originalRequest.headers.Authorization = `Bearer ${token}`;
        }
        originalRequest._retry = true;
        return executeRequest(originalRequest);
      })
      .catch((queueErr) => Promise.reject(queueErr));
  }

  // First request encountering 401: initiate refresh
  originalRequest._retry = true;

  try {
    const newAccessToken = await refreshAuthSession();

    if (originalRequest.headers?.set) {
      originalRequest.headers.set('Authorization', `Bearer ${newAccessToken}`);
    } else {
      originalRequest.headers = originalRequest.headers || {};
      originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
    }

    return executeRequest(originalRequest);
  } catch (refreshError) {
    return Promise.reject(refreshError);
  }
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
