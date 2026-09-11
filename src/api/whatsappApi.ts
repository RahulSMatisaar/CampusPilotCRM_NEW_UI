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
 * Send WhatsApp message to a single Lead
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