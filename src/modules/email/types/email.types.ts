export interface EmailTemplate {
  id: string;
  templateName: string;
  templateBody: string;
  communicationType: number;
  dltTemplateId?: string | null;
  subject?: string | null;
  builderType?: string | number | null;
  isVisibleToAllCounselors?: boolean;
  isPublished: boolean;
  isActive: boolean;
  createdAt?: string;
  msgTemplateId?: string | null;
  approvalStatus?: string | null;
  rejectionReason?: string | null;
  category?: string | null;
  language?: string | null;
}

export interface EmailTemplateListResponse {
  data: EmailTemplate[];
  pageNumber?: number;
  pageSize?: number;
  totalRecords?: number;
  totalPages?: number;
  hasNextPage?: boolean;
  hasPreviousPage?: boolean;
  meta?: unknown;
}

export interface EmailPreviewRequest {
  leadId: string;
  templateId: string;
  communicationType: number;
}

export interface EmailPreviewData {
  templateId: string;
  templateName: string;
  recipient: string;
  message: string;
  subject: string | null;
  variables: Record<string, string>;
}

export interface EmailPreviewResponse {
  success: boolean;
  message: string;
  data: EmailPreviewData;
  errors?: unknown;
}

export interface EmailAttachment {
  uri: string;
  name: string;
  mimeType?: string | null;
  size?: number | null;
}

export interface SendEmailRequest {
  leadId: string;
  to: string[];
  cc?: string[];
  bcc?: string[];
  subject: string;
  templateId: string;
  htmlBody: string;
  attachments?: EmailAttachment[];
  fromName?: string;
  fromEmail?: string;
  replyToEmail?: string;
  excludedTemplateAttachmentIds?: string[];
}

export interface SendEmailResponse {
  success: boolean;
  message: string;
  data?: unknown;
  errors?: unknown;
}

export interface EmailCommunicationLog {
  id?: string;
  communicationLogId?: string;
  leadId?: string;
  communicationType?: number | string;
  subject?: string | null;
  message?: string | null;
  htmlBody?: string | null;
  body?: string | null;
  recipient?: string | null;
  to?: string | string[] | null;
  cc?: string | string[] | null;
  bcc?: string | string[] | null;
  status?: string | null;
  createdAt?: string | null;
  sentAt?: string | null;
  createdBy?: string | null;
  attachments?: unknown[] | null;
  [key: string]: unknown;
}

export interface EmailCommunicationLogsResponse {
  success?: boolean;
  message?: string;
  data?: unknown;
  errors?: unknown;
}
