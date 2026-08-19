import { ENV } from './env';

export const API_ENDPOINTS = {
 AUTH: {
  LOGIN: `${ENV.AUTH_API_URL}/Auth/login`,

  FORGOT_PASSWORD:
    `${ENV.AUTH_API_URL}/Auth/forgot-password`,

  VERIFY_OTP:
    `${ENV.AUTH_API_URL}/Auth/verify-otp`,

  RESET_PASSWORD:
    `${ENV.AUTH_API_URL}/Auth/reset-password`,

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
  },
};