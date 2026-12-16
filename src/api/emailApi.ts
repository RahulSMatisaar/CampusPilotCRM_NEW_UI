import { Platform } from 'react-native';
import baseApi from './baseApi';
import { normalizeIosUploadFile } from '../utils/iosDocumentPicker';
import {
  EmailCommunicationLogsResponse,
  EmailPreviewRequest,
  EmailPreviewResponse,
  EmailTemplateListResponse,
  SendEmailRequest,
  SendEmailResponse,
} from '../modules/email/types/email.types';

/** Get active/published Email templates. CommunicationType 1 = Email. */
export const getEmailTemplates = async (): Promise<EmailTemplateListResponse> => {
  const response = await baseApi.get<EmailTemplateListResponse>('/Template', {
    params: {
      CommunicationType: 1,
      IsActive: true,
      IsPublished: true,
      PageSize: 1000,
    },
  });

  return response.data;
};

/** Generate the server-side preview with lead variables resolved. */
export const previewEmailTemplate = async (
  request: EmailPreviewRequest,
): Promise<EmailPreviewResponse> => {
  const response = await baseApi.post<EmailPreviewResponse>(
    '/Communication/preview',
    request,
  );

  return response.data;
};

/** Load email communication history for a lead. */
export const getLeadEmailHistory = async (
  leadId: string,
): Promise<EmailCommunicationLogsResponse> => {
  const response = await baseApi.get<EmailCommunicationLogsResponse>(
    `/Emails/${encodeURIComponent(leadId)}/communication-logs`,
  );

  return response.data;
};

/** Send an email using the existing multipart Communication/send API. */
export const sendEmail = async (
  request: SendEmailRequest,
): Promise<SendEmailResponse> => {
  const formData = new FormData();

  formData.append('LeadId', request.leadId);
  request.to.forEach(value => formData.append('To', value));
  (request.cc ?? []).forEach(value => formData.append('Cc', value));
  (request.bcc ?? []).forEach(value => formData.append('Bcc', value));
  formData.append('Subject', request.subject ?? '');
  formData.append('TemplateId', request.templateId);
  formData.append('HtmlBody', request.htmlBody ?? '');
  formData.append('FromName', request.fromName ?? '');
  formData.append('FromEmail', request.fromEmail ?? '');
  formData.append('ReplyToEmail', request.replyToEmail ?? '');

  (request.excludedTemplateAttachmentIds ?? []).forEach(value =>
    formData.append('ExcludedTemplateAttachmentIds', value),
  );

  (request.attachments ?? []).forEach(file => {
    const uploadFile = Platform.OS === 'ios'
      ? normalizeIosUploadFile(file, 'attachment')
      : file;
    formData.append('Attachments', {
      uri: uploadFile.uri,
      name: uploadFile.name,
      type: uploadFile.mimeType || 'application/octet-stream',
    } as any);
  });

  const response = await baseApi.post<SendEmailResponse>(
    '/Communication/send',
    formData,
    {
      headers: {
        // Let Axios/native networking set the multipart boundary.
        'Content-Type': 'multipart/form-data',
      },
      // baseApi's 15s default is too short to upload attachments on a mobile connection.
      timeout: request.attachments?.length ? 90000 : 30000,
    },
  );

  return response.data;
};

export interface ScheduleEmailRequest {
  LeadId: string | number;
  RecipientEmail: string;
  TemplateId: string | number;
  Subject: string;
  HtmlBody: string;
  ScheduledAt: string;
}

export interface ScheduleEmailResponse {
  success: boolean;
  message: string;
  data?: { scheduleId?: number | string; scheduledAt?: string } | null;
  errors?: unknown;
}

/** Schedule an email using the API's documented PascalCase JSON contract. */
export const scheduleEmail = async (
  request: ScheduleEmailRequest,
): Promise<ScheduleEmailResponse> => {
  const formData = new FormData();
  formData.append('LeadId', String(request.LeadId));
  formData.append('RecipientEmail', request.RecipientEmail);
  formData.append('TemplateId', String(request.TemplateId));
  formData.append('Subject', request.Subject);
  formData.append('HtmlBody', request.HtmlBody);
  formData.append('ScheduledAt', request.ScheduledAt);

  const response = await baseApi.post<ScheduleEmailResponse>(
    '/Communication/schedule-email',
    formData,
  );
  return response.data;
};
