export interface WhatsAppConversation {
  id: string;
  leadName: string;
  lastMessage: string;
  time: string;
  unreadCount: number;
}

export interface WhatsAppTemplate {
  id: string | number;
  templateName: string;
  templateBody: string;
  communicationType: number;
  dltTemplateId: string | null;
  subject: string | null;
  builderType: string | null;
  isVisibleToAllCounselors: boolean;
  isPublished: boolean;
  isActive: boolean;
  createdAt: string;
  msgTemplateId: string | null;
}

export interface WhatsAppTemplateListResponse {
  data: WhatsAppTemplate[];
  pageNumber: number;
  pageSize: number;
  totalRecords: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  meta: unknown;
}

export interface WhatsAppPreviewRequest {
  leadId: string;
  templateId: string;
  communicationType: number;
}

export interface WhatsAppPreviewData {
  templateId: string;
  templateName: string;
  recipient: string;
  message: string;
  subject: string | null;
  variables: Record<string, string>;
}

export interface WhatsAppPreviewResponse {
  success: boolean;
  message: string;
  data: WhatsAppPreviewData;
  errors: unknown;
}

export interface WhatsAppSendRequest {
  leadId: string;
  templateId: string;
}

export interface WhatsAppSendResponse {
  success: boolean;
  message: string;
  data: unknown;
  errors: unknown;
}