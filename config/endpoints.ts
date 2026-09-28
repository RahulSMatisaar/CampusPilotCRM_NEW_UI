import { ENV } from './env';

export const API_ENDPOINTS = {
 AUTH: {
  LOGIN: `${ENV.AUTH_API_URL}/Auth/login`,

  LOGOUT: `${ENV.AUTH_API_URL}/Auth/logout`,
  
  FORGOT_PASSWORD:
    `${ENV.AUTH_API_URL}/Auth/forgot-password`,

  
VERIFY_OTP:
  `${ENV.AUTH_API_URL}/Auth/verify-otp?tenantId=${ENV.TENANT_ID}`,

RESET_PASSWORD:
  `${ENV.AUTH_API_URL}/Auth/reset-password?tenantId=${ENV.TENANT_ID}`,

  SEND_OTP:
    `${ENV.AUTH_API_URL}/Auth/send-otp`,
},
  LEADS: {
    GET_ASSIGNED: `${ENV.LEAD_API_URL}/Leads/GetLeadsAssignedToUser`,
    GET_BY_ID: `${ENV.LEAD_API_URL}/Leads/GetLeadById`,
    CREATE: `${ENV.LEAD_API_URL}/Leads/CreateLead`,
    UPDATE: `${ENV.LEAD_API_URL}/Leads/UpdateLead`,
    DELETE: `${ENV.LEAD_API_URL}/Leads/DeleteLead`,
    GET_TIMELINE: `${ENV.LEAD_API_URL}/Leads/GetTimeline/GetTimeline`,
    QUICK_LEAD: `${ENV.LEAD_API_URL}/Leads/QuickLead`,
  },
  CALL_DETAILS: {
  CREATE:
    `${ENV.LEAD_API_URL}/CallDetails/Create`,

  GET_RECORDINGS_BY_LEAD_ID:
    `${ENV.LEAD_API_URL}/CallDetails/GetRecordingsByLeadId`,

  DOWNLOAD_RECORDING:
    `${ENV.LEAD_API_URL}/CallDetails/DownloadRecording`,
},
};