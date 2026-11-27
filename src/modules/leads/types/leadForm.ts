import type {
  AcademicPayload,
  LeadDocumentPayload,
  LeadJourneyPayload,
  PreferencePayload,
} from '../../../api/leadApi';

export interface OptionFormFile {
  uri?: string;
  name: string;
  mimeType?: string;
  size?: number | null;
  documentId?: number | string | null;
  documentTypeId?: number | null;
  documentPurpose?: string;
  storedFileName?: string;
  fileUrl?: string;
  contentType?: string;
  fileSize?: number | null;
  uploadedAt?: string | null;
  isExisting?: boolean;
}

export interface LeadFormState {
  studentName: string;
  studentMobile: string;
  parentMobile: string;
  email: string;

  stateId: number;
  cityId: number;
  districtId: number;
  talukaId: number;
  casteId: number;
  gender: number;

  remarks: string;

  programName?: string;
  campaignId?: number;
  campaignName?: string;
  campaignLocked?: boolean;
  fallbackNames?: Record<string, string>;

  academic: AcademicPayload;

  preferences: PreferencePayload[];

  leadJourney: LeadJourneyPayload;

  leadDocuments: LeadDocumentPayload[];

  submittedDocumentTypeIds: number[];

  optionFile?: OptionFormFile | null;
  initialOptionDocId?: number | string | null;
}