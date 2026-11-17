import { ENV } from './env';

export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: `${ENV.AUTH_API_URL}/Auth/login`,
    REFRESH_TOKEN: `${ENV.AUTH_API_URL}/Auth/refresh-token`,
    LOGOUT: `${ENV.AUTH_API_URL}/Auth/logout`,
    FORGOT_PASSWORD: `${ENV.AUTH_API_URL}/Auth/forgot-password`,
    VERIFY_OTP: `${ENV.AUTH_API_URL}/Auth/verify-otp?tenantId=${ENV.TENANT_ID}`,
    RESET_PASSWORD: `${ENV.AUTH_API_URL}/Auth/reset-password?tenantId=${ENV.TENANT_ID}`,
    SEND_OTP: `${ENV.AUTH_API_URL}/Auth/send-otp`,
    USERS: `${ENV.AUTH_API_URL}/Users`,
    USER_DETAILS: `${ENV.AUTH_API_URL}/Users/details`,
  },
  LEADS: {
    SEARCH: `${ENV.LEAD_API_URL}/Leads/GetLeadsAssignedToUser`,
    GET_ASSIGNED: `${ENV.LEAD_API_URL}/Leads/GetLeadsAssignedToUser`,
    GET_BY_ID: `${ENV.LEAD_API_URL}/Leads/GetLeadById`,
    CREATE: `${ENV.LEAD_API_URL}/Leads/Create`,
    UPDATE: `${ENV.LEAD_API_URL}/Leads/UpdateLead`,
    DELETE: `${ENV.LEAD_API_URL}/Leads/DeleteLead`,
    GET_TIMELINE: `${ENV.LEAD_API_URL}/Leads/GetTimeline/GetTimeline`,
    QUICK_LEAD: `${ENV.LEAD_API_URL}/Leads/QuickLead`,
  },
  CALL_DETAILS: {
    CREATE: `${ENV.LEAD_API_URL}/CallDetails/Create`,
    GET_RECORDINGS_BY_LEAD_ID: `${ENV.LEAD_API_URL}/CallDetails/GetRecordingsByLeadId`,
    DOWNLOAD_RECORDING: `${ENV.LEAD_API_URL}/CallDetails/DownloadRecording`,
  },
  // Mobile call trigger (web CRM "Call" -> this app). Hosted by the Lead API.
  MOBILE_DEVICES: {
    REGISTER: `${ENV.LEAD_API_URL}/mobile-devices/register`,
    UNREGISTER: `${ENV.LEAD_API_URL}/mobile-devices/unregister`,
    HEARTBEAT: `${ENV.LEAD_API_URL}/mobile-devices/heartbeat`,
  },
  // The signed-in user's notification inbox (Alerts tab). Hosted by the Lead API.
  NOTIFICATIONS: {
    LIST: `${ENV.LEAD_API_URL}/notifications`,
    UNREAD_COUNT: `${ENV.LEAD_API_URL}/notifications/unread-count`,
    READ: (id: number) => `${ENV.LEAD_API_URL}/notifications/${id}/read`,
    READ_ALL: `${ENV.LEAD_API_URL}/notifications/read-all`,
  },
  MOBILE_CALLS: {
    ACK: (requestId: string) =>
      `${ENV.LEAD_API_URL}/mobile-calls/${encodeURIComponent(requestId)}/ack`,
  },
  REALTIME: {
    // SignalR hub on the Lead API host: <LEAD_API_URL without /api>/hubs/calling
    CALLING_HUB: `${ENV.LEAD_API_URL.replace(/\/api\/?$/i, '')}/hubs/calling`,
  },
};
