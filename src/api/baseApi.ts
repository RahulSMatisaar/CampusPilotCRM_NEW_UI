import axios from 'axios';
import { ENV } from '../../config/env';
import { store } from '../store';

// Many modules (leadApi, followUpApi, ...) call the default axios instance directly. Without a default
// timeout those requests can hang forever on a bad network and leave screens spinning.
// Requests that upload/download files set their own, longer timeout.
axios.defaults.timeout = 30000;

// Every call says it comes from the mobile app, so Matisaar Pulse can tell the app's API traffic from the web CRM's
// (the services copy X-Client into what they report). Both the shared instance and the default axios carry it.
axios.defaults.headers.common['X-Client'] = 'mobile';

const baseApi = axios.create({
  baseURL: ENV.LEAD_API_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    'X-Client': 'mobile',
  },
});

/* =========================================================
   DEV-ONLY REQUEST LOGGING (secrets masked)
   Never log in release builds: logcat is readable by anyone with adb access,
   and bodies/headers carry passwords, OTPs and bearer tokens.
========================================================= */

const SENSITIVE_KEY =
  /pass(word)?|otp|token|secret|authorization|ack/i;

const redact = (value: unknown, depth = 0): unknown => {
  if (depth > 5 || value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(item => redact(item, depth + 1));
  }
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    out[key] = SENSITIVE_KEY.test(key) ? '***' : redact(val, depth + 1);
  }
  return out;
};

const redactBody = (data: unknown): unknown => {
  if (typeof data === 'string') {
    try {
      return redact(JSON.parse(data));
    } catch {
      return '[string body]';
    }
  }
  if (data && typeof (data as any).append === 'function') {
    return '[FormData]';
  }
  return redact(data);
};

const devLog = (...args: unknown[]) => {
  if (__DEV__) {
    console.log(...args);
  }
};

baseApi.interceptors.request.use((config) => {
  const token = store.getState().auth.accessToken;

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  // For FormData / multipart uploads, delete Content-Type so boundary is generated automatically
  if (config.data && (config.data instanceof FormData || typeof (config.data as any).append === 'function')) {
    if (config.headers) {
      if (typeof (config.headers as any).delete === 'function') {
        (config.headers as any).delete('Content-Type');
        (config.headers as any).delete('content-type');
      }
      delete config.headers['Content-Type'];
      delete config.headers['content-type'];
    }
  }

  devLog('REQUEST =>', config.method?.toUpperCase(), config.url, redactBody(config.data));

  return config;
});

baseApi.interceptors.response.use(
  (response) => {
    devLog('RESPONSE =>', response.status, response.config?.url, redact(response.data));
    return response;
  },
  (error) => {
    devLog(
      'ERROR =>',
      error.message,
      error.response?.status,
      error.config?.url,
      redact(error.response?.data),
    );
    return Promise.reject(error);
  },
);

export default baseApi;
