import baseApi from './baseApi';

import {
  WhatsAppTemplateListResponse,
  WhatsAppPreviewRequest,
  WhatsAppPreviewResponse,
  WhatsAppSendRequest,
  WhatsAppSendResponse,
} from '../modules/whatsapp/types/whatsapp.types';

/**
 * Get WhatsApp templates
 *
 * baseApi already contains /api in its baseURL,
 * so endpoint paths must NOT start with /api.
 */
export const getWhatsAppTemplates =
  async (): Promise<WhatsAppTemplateListResponse> => {
    const response =
      await baseApi.get<WhatsAppTemplateListResponse>(
        '/Template',
        {
          params: {
            CommunicationType: 3,
            IsActive: true,
            IsPublished: true,
            PageSize: 1000,
          },
        },
      );

    return response.data;
  };

/**
 * Generate WhatsApp message preview
 */
export const previewWhatsAppTemplate =
  async (
    request: WhatsAppPreviewRequest,
  ): Promise<WhatsAppPreviewResponse> => {
    const response =
      await baseApi.post<WhatsAppPreviewResponse>(
        '/Communication/preview',
        request,
      );

    return response.data;
  };

/**
 * Send WhatsApp message to a single Lead via Official API.
 */
export const sendWhatsAppMessage =
  async (
    request: WhatsAppSendRequest,
  ): Promise<WhatsAppSendResponse> => {
    const response =
      await baseApi.post<WhatsAppSendResponse>(
        '/WhatsApp/send-single',
        request,
      );

    return response.data;
  };

/**
 * Request to log a WhatsApp Web dispatch and receive its wa.me URL.
 * The backend records the communication as Open; the user sends the
 * message manually from WhatsApp.
 */
export interface OpenWhatsAppMessageRequest {
  leadId: string;
  templateId: string;
  recipient: string;
  message: string;
}

export interface OpenWhatsAppMessageResponse {
  success?: boolean;
  message?: string;
  data?: {
    communicationLogId?: number | string;
    whatsAppUrl?: string;
  };
  communicationLogId?: number | string;
  whatsAppUrl?: string;
}

export const openWhatsAppMessage = async (
  request: OpenWhatsAppMessageRequest,
): Promise<OpenWhatsAppMessageResponse> => {
  const response = await baseApi.post<OpenWhatsAppMessageResponse>(
    '/Communication/open',
    request,
  );

  return response.data;
};

export interface ScheduleWhatsAppRequest {
  leadId: string;
  templateId: string;
  templateName: string;
  dynamicVariables: Record<string, string> | null;
  scheduledAt: string;
}

export interface ScheduleWhatsAppResponse {
  success: boolean;
  message: string;
  data?: { scheduleId?: number | string; scheduledAt?: string } | null;
  errors?: unknown;
}

/** Schedule a WhatsApp template through the official WhatsApp API. */
export const scheduleWhatsAppMessage = async (
  request: ScheduleWhatsAppRequest,
): Promise<ScheduleWhatsAppResponse> => {
  const response = await baseApi.post<ScheduleWhatsAppResponse>(
    '/WhatsApp/schedule',
    request,
  );
  return response.data;
};
