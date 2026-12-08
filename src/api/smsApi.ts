import baseApi from './baseApi';
import {
  SendSmsRequest,
  SendSmsResponse,
  SmsPreviewRequest,
  SmsPreviewResponse,
  SmsTemplateDetails,
  SmsTemplateListResponse,
} from '../modules/sms/types/sms.types';

/**
 * Get active and published SMS templates.
 * CommunicationType 2 = SMS.
 */
export const getSmsTemplates =
  async (): Promise<SmsTemplateListResponse> => {
    const response = await baseApi.get<SmsTemplateListResponse>(
      '/Template',
      {
        params: {
          CommunicationType: 2,
          IsActive: true,
          IsPublished: true,
          PageSize: 1000,
        },
      },
    );

    return response.data;
  };

/** Get the complete details of one SMS template. */
export const getSmsTemplateById =
  async (templateId: number | string): Promise<SmsTemplateDetails> => {
    const response = await baseApi.get<SmsTemplateDetails>(
      `/Template/${encodeURIComponent(String(templateId))}`,
    );

    return response.data;
  };

/** Generate an SMS preview with lead variables resolved by the backend. */
export const previewSmsTemplate =
  async (request: SmsPreviewRequest): Promise<SmsPreviewResponse> => {
    const response = await baseApi.post<SmsPreviewResponse>(
      '/Communication/preview',
      request,
    );

    return response.data;
  };

/** Queue an SMS for one lead through the configured SMS gateway. */
export const sendSms =
  async (request: SendSmsRequest): Promise<SendSmsResponse> => {
    const response = await baseApi.post<SendSmsResponse>(
      '/Communication/send-sms',
      request,
    );

    return response.data;
  };

export interface ScheduleSmsRequest {
  leadId: string | number;
  recipientMobile: string;
  templateId: string | number;
  templateName: string;
  messageText: string;
  scheduledAt: string;
}

export interface ScheduleSmsResponse {
  success: boolean;
  message: string;
  data?: { scheduleId?: number | string; scheduledAt?: string } | null;
  errors?: unknown;
}

/** Schedule an SMS using the supplied API contract. */
export const scheduleSms = async (
  request: ScheduleSmsRequest,
): Promise<ScheduleSmsResponse> => {
  const response = await baseApi.post<ScheduleSmsResponse>(
    '/Communication/schedule-sms',
    request,
  );
  return response.data;
};
