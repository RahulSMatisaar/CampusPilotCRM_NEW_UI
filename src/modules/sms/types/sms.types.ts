export interface SmsTemplate {
  id: number | string;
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

export interface SmsTemplateListResponse {
  data: SmsTemplate[];
  pageNumber?: number;
  pageSize?: number;
  totalRecords?: number;
  totalPages?: number;
  hasNextPage?: boolean;
  hasPreviousPage?: boolean;
  meta?: unknown;
}

export interface SmsTemplateDetails extends SmsTemplate {
  variables?: unknown[];
  visibleRoleIds?: number[];
  visibleUserIds?: number[];
  visibleUsers?: unknown[];
  attachments?: unknown[];
  headerFormat?: string | null;
  headerText?: string | null;
  headerMediaUrl?: string | null;
  footerText?: string | null;
  buttonsJson?: string | null;
}

export interface SmsPreviewRequest {
  leadId: string | number;
  templateId: string | number;
  communicationType: 2;
}

export interface SmsPreviewData {
  templateId: string | number;
  templateName: string;
  recipient: string;
  message: string;
  subject?: string | null;
  variables?: Record<string, string>;
}

export interface SmsPreviewResponse {
  success: boolean;
  message: string;
  data: SmsPreviewData;
  errors?: unknown;
}

export interface SendSmsRequest {
  leadId: string | number;
  mobileNumber: string;
  templateId: string | number;
  message: string;
}

export interface SendSmsResponse {
  success?: boolean;
  message: string;
  data?: unknown;
  errors?: unknown;
}
