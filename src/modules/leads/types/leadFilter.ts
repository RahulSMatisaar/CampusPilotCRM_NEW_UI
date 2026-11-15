export interface LeadFilterState {
  // Basic filters
  search: string;

  statusId: number | null;
  subStatusId: number | null;

  channelId: number | null;
  sourceId: number | null;
  uniqueSourceId: number | null;

  leadOwnerId: number | null;

  programId: number | null;
  preferredCourseId: number | null;
  shiftId: number | null;

  // Lead state
  isTouched: boolean | null;
  isUntouched: boolean | null;
  isVerified: boolean | null;

  // Lead age
  leadAgeFrom: number | null;
  leadAgeTo: number | null;

  // Lead score
  leadScoreFrom: number | null;
  leadScoreTo: number | null;

  // Contact availability
  isPrimaryEmailPresent: boolean | null;
  isPrimaryMobilePresent: boolean | null;
  isAlternateEmailPresent: boolean | null;
  isAlternateMobilePresent: boolean | null;
  isFatherEmailPresent: boolean | null;
  isMotherEmailPresent: boolean | null;
  isMotherMobilePresent: boolean | null;

  // Campaign
  campaignName: string;

  // Communication
  communicationTypeId: number | null;

  // Verification
  verificationDoneViaId: number | null;

  // Date filters
  fromCreationDate: string | null;
  toCreationDate: string | null;

  fromModificationDate: string | null;
  toModificationDate: string | null;

  fromNextActionDate: string | null;
  toNextActionDate: string | null;

  fromReferredUpdateDate: string | null;
  toReferredUpdateDate: string | null;

  fromAutomatedUpdateDate: string | null;
  toAutomatedUpdateDate: string | null;

  // Pagination
  pageNumber: number;
  pageSize: number;
}

export const initialLeadFilterState: LeadFilterState = {
  search: '',

  statusId: null,
  subStatusId: null,

  channelId: null,
  sourceId: null,
  uniqueSourceId: null,

  leadOwnerId: null,

  programId: null,
  preferredCourseId: null,
  shiftId: null,

  isTouched: null,
  isUntouched: null,
  isVerified: null,

  leadAgeFrom: null,
  leadAgeTo: null,

  leadScoreFrom: null,
  leadScoreTo: null,

  isPrimaryEmailPresent: null,
  isPrimaryMobilePresent: null,
  isAlternateEmailPresent: null,
  isAlternateMobilePresent: null,
  isFatherEmailPresent: null,
  isMotherEmailPresent: null,
  isMotherMobilePresent: null,

  campaignName: '',

  communicationTypeId: null,

  verificationDoneViaId: null,

  fromCreationDate: null,
  toCreationDate: null,

  fromModificationDate: null,
  toModificationDate: null,

  fromNextActionDate: null,
  toNextActionDate: null,

  fromReferredUpdateDate: null,
  toReferredUpdateDate: null,

  fromAutomatedUpdateDate: null,
  toAutomatedUpdateDate: null,

  pageNumber: 1,
  pageSize: 10,
};

export interface SavedFilterSummary {
  id: string;
  filterName: string;
  visibleUsers: string[];
  createdBy: string;
  createdById: string;
  createdAt: string;
}

export interface SavedFilterResponse {
  id: string;
  filterName: string;
  visibleUserIds: number[];
  filter: LeadFilterState;
}

export interface CreateSavedFilterRequest {
  filterName: string;
  visibleUserIds: number[];
  filter: LeadFilterState;
}

export interface UpdateSavedFilterRequest {
  filterName: string;
  visibleUserIds: number[];
  filter: LeadFilterState;
}
