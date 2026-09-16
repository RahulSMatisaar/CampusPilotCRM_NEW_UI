import {
  AcademicPayload,
  LeadDocumentPayload,
  LeadJourneyPayload,
  PreferencePayload,
} from '../../../api/leadApi';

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

  academic: AcademicPayload;

  preferences: PreferencePayload[];

  leadJourney: LeadJourneyPayload;

  leadDocuments: LeadDocumentPayload[];

  submittedDocumentTypeIds: number[];
}