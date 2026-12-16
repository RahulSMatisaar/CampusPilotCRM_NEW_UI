import { Platform } from 'react-native';
import {
  deleteLeadDocument,
  getOptionFormDocument,
  getSubStatusesForStatus,
  uploadOptionFormFile,
} from '../../../api/leadApi';
import { resolveIosMimeType } from '../../../utils/iosDocumentPicker';
import type {
  AcademicPayload,
  DropdownResponse,
  LeadDocumentPayload,
} from '../../../api/leadApi';
import type { LeadFormState, OptionFormFile } from '../types/leadForm';
import {
  getAcademicProgramName,
  isAcademicFieldVisible,
} from './academicProgramFields';
import {
  getLeadEmailError,
  getParentMobileError,
  getStudentMobileError,
  isAdmittedLeadStatus,
  meaningfulTextError,
  validateStudentName,
} from './leadValidation';

export const LEAD_FORM_TAB_ORDER = ['student', 'academic', 'documents', 'option'] as const;

export const createEmptyAcademic = (): AcademicPayload => ({
  tenthPercentage: null,
  twelthPercentage: null,
  diplomaPercentage: null,
  graduationPercentage: null,
  hscPcmTotal: null,
  hscPmsTotal: null,
  jeeAttemptStatus: '',
  jeeScore: null,
  cetPcmScore: null,
  diplomaStreamId: null,
  entranceExamId: null,
  entranceExamPercentile: null,
  lastInstitute: '',
  comment: '',
});

export const getStudentStepError = (
  form: LeadFormState,
  locks: Record<string, boolean> = {},
): string | null => {
  if (!locks.studentName) {
    const nameError = validateStudentName(form.studentName || '');
    if (nameError) return nameError;
  }

  if (!locks.studentMobile) {
    const mobileError = getStudentMobileError(form.studentMobile || '');
    if (mobileError) return mobileError;
  }

  if (!locks.parentMobile) {
    const parentMobileError = getParentMobileError(form.parentMobile || '', form.studentMobile || '');
    if (parentMobileError) return parentMobileError;
  }

  if (!locks.email) {
    const emailError = getLeadEmailError(form.email || '');
    if (emailError) return emailError;
  }

  const programId = form.preferences?.[0]?.programIds?.[0] ?? 0;
  if (!locks.program && !programId) return 'Program is required.';

  if (!locks.remarks) {
    const remarkError = meaningfulTextError('Remark', form.remarks);
    if (remarkError) return remarkError;
  }

  return null;
};

export const getAcademicStepIssue = (
  form: LeadFormState,
  dropdowns: DropdownResponse,
): { field: string; message: string } | null => {
  const commentError = meaningfulTextError('Remark', form.academic?.comment);
  if (commentError) {
    return { field: 'comment', message: commentError };
  }

  const a = form.academic;
  const programName = getAcademicProgramName(form, dropdowns);
  const fields: Array<{
    field: Parameters<typeof isAcademicFieldVisible>[0];
    label: string;
    value: number | null | undefined;
    type: 'percent' | 'score';
  }> = [
    { field: 'tenthPercentage', label: 'SSC Percentage', value: a.tenthPercentage, type: 'percent' },
    { field: 'twelthPercentage', label: 'HSC Percentage', value: a.twelthPercentage, type: 'percent' },
    { field: 'diplomaPercentage', label: 'Diploma Percentage', value: a.diplomaPercentage, type: 'percent' },
    { field: 'graduationPercentage', label: 'Graduation Percentage', value: a.graduationPercentage, type: 'percent' },
    { field: 'entranceExamPercentile', label: 'Entrance Exam Percentile', value: a.entranceExamPercentile, type: 'percent' },
    { field: 'hscPcmTotal', label: 'HSC PCM Total', value: a.hscPcmTotal, type: 'score' },
    { field: 'hscPmsTotal', label: 'HSC PCB Total', value: a.hscPmsTotal, type: 'score' },
    { field: 'jeeScore', label: 'JEE Total Score', value: a.jeeAttemptStatus === 'Attempted' ? a.jeeScore : null, type: 'score' },
    { field: 'cetPcmScore', label: 'CETPCM Total Marks', value: a.cetPcmScore, type: 'score' },
  ];

  for (const item of fields) {
    if (!isAcademicFieldVisible(item.field, programName)) continue;
    const value = item.value;
    if (value === null || value === undefined) continue;
    if (!Number.isFinite(value)) return { field: item.field, message: `${item.label} must be a valid number.` };
    if (value < 0) return { field: item.field, message: `${item.label} cannot be negative.` };
    if (item.type === 'percent' && value > 100) {
      return { field: item.field, message: `${item.label} must be between 0% and 100%.` };
    }
    if (item.type === 'percent' && String(value).includes('.') && String(value).split('.')[1].length > 2) {
      return { field: item.field, message: `${item.label} can have at most 2 decimal places.` };
    }
    if (item.type === 'score' && value > 999) {
      return { field: item.field, message: `${item.label} must be 999 or less.` };
    }
  }
  return null;
};

export const getDocumentsStepError = (form: LeadFormState): string | null =>
  meaningfulTextError('Remark', form.remarks);

export async function resolveStatusAndSubStatusForSubmit(
  form: LeadFormState,
  dropdowns: DropdownResponse,
  allowAdmitted: boolean,
): Promise<{ statusId: number; subStatusId: number }> {
  let resolvedStatusId = Number(form.leadJourney?.leadStatusMasterId) || 0;
  let resolvedSubStatusId = Number(form.leadJourney?.subStatusId) || 0;

  if (!resolvedStatusId) {
    const rawStatuses = dropdowns?.LeadStatus?.data ?? [];
    const statuses = allowAdmitted
      ? rawStatuses
      : rawStatuses.filter((s) => !isAdmittedLeadStatus(s?.name));

    const newStatus =
      statuses.find((s) => {
        const sName = String(s?.name || '')
          .trim()
          .toLowerCase()
          .replace(/^\d+\s*[-.:]\s*/, '');
        return sName === 'new' || sName.startsWith('new');
      }) || statuses[0];

    if (newStatus?.id) {
      resolvedStatusId = Number(newStatus.id) || 0;
    }
  }

  if (!resolvedSubStatusId && resolvedStatusId > 0) {
    try {
      const subStatuses = await getSubStatusesForStatus(resolvedStatusId);
      const notCalledSub =
        subStatuses.find((ss) => {
          const sName = String(ss?.name || '').trim().toLowerCase();
          return sName === 'not call' || sName === 'not called' || sName.includes('not call');
        }) || subStatuses[0];

      if (notCalledSub?.id) {
        resolvedSubStatusId = Number(notCalledSub.id) || 0;
      }
    } catch (e) {
      console.warn('[leadFormHelpers] Failed to resolve default subStatus:', e);
    }
  }

  return { statusId: resolvedStatusId, subStatusId: resolvedSubStatusId };
}

export function buildAcademicPayloadForSubmit(
  form: LeadFormState,
  dropdowns: DropdownResponse,
): AcademicPayload {
  const programName = getAcademicProgramName(form, dropdowns);
  const a = form.academic;
  const visible = (field: Parameters<typeof isAcademicFieldVisible>[0]) =>
    isAcademicFieldVisible(field, programName);

  return {
    tenthPercentage: visible('tenthPercentage') ? (a.tenthPercentage ?? null) : null,
    twelthPercentage: visible('twelthPercentage') ? (a.twelthPercentage ?? null) : null,
    diplomaPercentage: visible('diplomaPercentage') ? (a.diplomaPercentage ?? null) : null,
    graduationPercentage: visible('graduationPercentage') ? (a.graduationPercentage ?? null) : null,
    hscPcmTotal: visible('hscPcmTotal') ? (a.hscPcmTotal ?? null) : null,
    hscPmsTotal: visible('hscPmsTotal') ? (a.hscPmsTotal ?? null) : null,
    jeeAttemptStatus: visible('jeeScore') ? (a.jeeAttemptStatus || '') : null,
    jeeScore:
      visible('jeeScore') && a.jeeAttemptStatus === 'Attempted'
        ? (a.jeeScore ?? null)
        : null,
    cetPcmScore: visible('cetPcmScore') ? (a.cetPcmScore ?? null) : null,
    diplomaStreamId: visible('diplomaStreamId') ? (a.diplomaStreamId || null) : null,
    entranceExamId: visible('entranceExamId') ? (a.entranceExamId || null) : null,
    entranceExamPercentile: visible('entranceExamPercentile') ? (a.entranceExamPercentile ?? null) : null,
    lastInstitute: visible('lastInstitute') ? (a.lastInstitute || '') : '',
    comment: a.comment || form.remarks || '',
  };
}

export async function prepareOptionFormDocuments(
  form: LeadFormState,
  editLeadId?: string | number | null,
): Promise<LeadDocumentPayload[]> {
  const optionFile = form.optionFile;
  if (optionFile && !optionFile.isExisting && optionFile.uri) {
    return await uploadOptionFormFile(
      {
        uri: optionFile.uri,
        name: optionFile.name,
        mimeType: optionFile.mimeType,
        size: optionFile.size,
      },
      editLeadId,
    );
  }

  if (optionFile && optionFile.isExisting) {
    const resolvedIosType = Platform.OS === 'ios'
      ? resolveIosMimeType(optionFile.name, optionFile.fileUrl || optionFile.storedFileName)
      : '';
    const fallbackContentType =
      resolvedIosType && resolvedIosType !== 'application/octet-stream'
        ? resolvedIosType
        : 'application/pdf';
    return [
      {
        documentId: optionFile.documentId ?? null,
        documentTypeId: optionFile.documentTypeId ? Number(optionFile.documentTypeId) : null,
        documentPurpose: optionFile.documentPurpose || 'OptionForm',
        originalFileName: optionFile.name,
        storedFileName: optionFile.storedFileName || '',
        fileUrl: optionFile.fileUrl || '',
        contentType: optionFile.contentType || fallbackContentType,
        fileSize: optionFile.fileSize ?? null,
        uploadedAt: optionFile.uploadedAt ?? null,
      },
    ];
  }

  if (editLeadId && form.initialOptionDocId && !optionFile) {
    await deleteLeadDocument(form.initialOptionDocId);
  }

  return [];
}

const toNullableNum = (val: unknown): number | null => {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
};

const toNullableAcademicNum = (val: unknown): number | null => {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) && n !== 0 ? n : null;
};

const toNullableId = (val: unknown): number | null => {
  const n = toNullableNum(val);
  return n !== null && n > 0 ? n : null;
};

export function mapApiLeadToForm(lead: any, fallbackOwnerId: number): LeadFormState {
  const basic = lead?.leadBasic || lead?.basic || lead || {};
  const preference = lead?.preferences?.[0] || lead?.preference || {};
  const academic = lead?.academic || lead?.leadAcademic || {};
  const journey = lead?.leadJourney || {};

  let programIds: number[] = [];
  if (preference?.programId !== undefined && preference?.programId !== null) {
    programIds = [Number(preference.programId)];
  } else if (Array.isArray(preference?.programIds) && preference.programIds.length > 0) {
    programIds = preference.programIds.map(Number);
  } else if (lead?.programId) {
    programIds = [Number(lead.programId)];
  }

  let courseId = 0;
  if (Array.isArray(preference?.courseIds) && preference.courseIds.length > 0) {
    courseId = Number(preference.courseIds[0]);
  } else if (preference?.courseId !== undefined && preference?.courseId !== null) {
    courseId = Number(preference.courseId);
  } else if (lead?.courseId) {
    courseId = Number(lead.courseId);
  }

  const rawCatIds =
    Array.isArray(preference?.admissionCategoryIds) && preference.admissionCategoryIds.length > 0
      ? preference.admissionCategoryIds
      : preference?.admissionCategoryId
        ? [preference.admissionCategoryId]
        : Array.isArray(lead?.admissionCategoryIds)
          ? lead.admissionCategoryIds
          : [];
  const admissionCategoryIds = rawCatIds
    .map((c: any) => Number(c && typeof c === 'object' ? (c.id ?? c.admissionCategoryId) : c))
    .filter((id: number) => Number.isFinite(id) && id > 0);

  let gender = 0;
  if (basic.genderId !== undefined && basic.genderId !== null) {
    gender = Number(basic.genderId) || 0;
  } else if (basic.gender === 1 || basic.gender === 'Male') {
    gender = 1;
  } else if (basic.gender === 2 || basic.gender === 'Female') {
    gender = 2;
  } else if (basic.gender === 3 || basic.gender === 'Other') {
    gender = 3;
  } else if (basic.gender) {
    gender = Number(basic.gender) || 0;
  }

  const submittedRaw =
    (Array.isArray(lead?.submittedDocuments) && lead.submittedDocuments.length > 0
      ? lead.submittedDocuments
      : null) ??
    lead?.submittedDocumentTypeIds ??
    lead?.SubmittedDocumentTypeIds ??
    lead?.documentSubmittedIds ??
    lead?.DocumentSubmittedIds ??
    lead?.documentsSubmitted ??
    lead?.DocumentsSubmitted ??
    [];

  const submittedDocumentTypeIds = Array.isArray(submittedRaw)
    ? submittedRaw
        .map((entry: any) =>
          Number(
            entry && typeof entry === 'object'
              ? entry.documentTypeId ??
                entry.DocumentTypeId ??
                entry.documentId ??
                entry.DocumentId ??
                entry.id ??
                entry.Id
              : entry,
          ),
        )
        .filter((n: number) => Number.isFinite(n) && n > 0)
    : [];

  const docsList = [
    ...(Array.isArray(lead?.leadDocuments) ? lead.leadDocuments : []),
    ...(Array.isArray(lead?.documents) ? lead.documents : []),
  ];
  const foundOptionDoc = getOptionFormDocument(docsList);
  let optionFile: OptionFormFile | null = null;
  let initialOptionDocId: number | string | null = null;

  if (foundOptionDoc) {
    initialOptionDocId = foundOptionDoc.documentId ?? foundOptionDoc.id ?? null;
    const optionDocName =
      foundOptionDoc.originalFileName ||
      foundOptionDoc.fileName ||
      foundOptionDoc.name ||
      'Option Form Attachment';
    const resolvedIosType = Platform.OS === 'ios'
      ? resolveIosMimeType(optionDocName, foundOptionDoc.fileUrl || foundOptionDoc.storedFileName)
      : '';
    const fallbackContentType =
      resolvedIosType && resolvedIosType !== 'application/octet-stream'
        ? resolvedIosType
        : 'application/pdf';
    optionFile = {
      name: optionDocName,
      fileUrl: foundOptionDoc.fileUrl || '',
      storedFileName: foundOptionDoc.storedFileName || '',
      documentId: initialOptionDocId,
      documentTypeId: foundOptionDoc.documentTypeId ? Number(foundOptionDoc.documentTypeId) : null,
      documentPurpose: foundOptionDoc.documentPurpose || 'OptionForm',
      contentType: foundOptionDoc.contentType || fallbackContentType,
      fileSize: foundOptionDoc.fileSize ?? null,
      uploadedAt: foundOptionDoc.uploadedAt ?? null,
      isExisting: true,
    };
  }

  const jeeScore = toNullableAcademicNum(academic.jeeScore);
  const jeeAttemptStatus =
    academic.jeeAttemptStatus || (jeeScore !== null ? 'Attempted' : '');

  return {
    leadCode: lead?.leadCode ?? basic.leadCode ?? '',
    studentName: basic.studentName ?? lead?.studentName ?? '',
    studentMobile: basic.studentMobile ?? lead?.studentMobile ?? '',
    parentMobile: basic.parentMobile ?? lead?.parentMobile ?? '',
    email: basic.email ?? lead?.email ?? '',
    stateId: Number(basic.stateId ?? lead?.stateId ?? 0),
    cityId: Number(basic.cityId ?? lead?.cityId ?? 0),
    districtId: Number(basic.districtId ?? lead?.districtId ?? 0),
    talukaId: Number(basic.talukaId ?? lead?.talukaId ?? 0),
    casteId: Number(basic.casteId ?? lead?.casteId ?? 0),
    gender,
    remarks: basic.remarks || journey?.notes || lead?.remarks || '',
    programName: preference?.programName ?? lead?.programName ?? '',
    campaignId: 0,
    campaignName: journey?.campaignName || '',
    campaignLocked: Boolean(journey?.campaignName) && !lead?.isDraft,
    fallbackNames: {
      caste: basic.casteName ?? lead?.casteName ?? '',
      state: basic.stateName ?? lead?.stateName ?? '',
      district: basic.districtName ?? lead?.districtName ?? '',
      taluka: basic.talukaName ?? lead?.talukaName ?? '',
      city: basic.cityName ?? lead?.cityName ?? '',
      program: preference?.programName ?? lead?.programName ?? '',
      course: preference?.courseNames?.[0] ?? preference?.courseName ?? lead?.courseName ?? '',
      channel: journey?.channelName ?? lead?.channelName ?? '',
      source: journey?.sourceNames?.[0] ?? journey?.sourceName ?? lead?.sourceName ?? '',
      status: journey?.leadStatusName ?? journey?.statusName ?? lead?.leadStatusName ?? lead?.statusName ?? '',
      subStatus: journey?.subStatusName ?? lead?.subStatusName ?? '',
      owner: journey?.leadOwnerName ?? lead?.leadOwnerName ?? '',
      enquiredFor: journey?.enquiredForName ?? basic?.enquiredForName ?? lead?.enquiredForName ?? '',
    },
    academic: {
      tenthPercentage: toNullableAcademicNum(academic.tenthPercentage),
      twelthPercentage: toNullableAcademicNum(academic.twelthPercentage),
      diplomaPercentage: toNullableAcademicNum(academic.diplomaPercentage),
      graduationPercentage: toNullableAcademicNum(academic.graduationPercentage),
      hscPcmTotal: toNullableAcademicNum(academic.hscPcmTotal),
      hscPmsTotal: toNullableAcademicNum(academic.hscPmsTotal),
      jeeAttemptStatus,
      jeeScore,
      cetPcmScore: toNullableAcademicNum(academic.cetPcmScore),
      diplomaStreamId: toNullableId(academic.diplomaStreamId),
      entranceExamId: toNullableId(academic.entranceExamId),
      entranceExamPercentile: toNullableAcademicNum(academic.entranceExamPercentile),
      lastInstitute: academic.lastInstitute ?? '',
      comment: academic.comment ?? '',
    },
    preferences: [
      {
        preferenceId: preference?.preferenceId ?? null,
        courseId,
        programIds,
        shiftId: Number(preference?.shiftId ?? 0),
        admissionTypeId: Number(preference?.admissionTypeId ?? 0),
        admissionCategoryId: admissionCategoryIds[0] ?? 0,
        admissionCategoryIds,
        escalationCallId: Number(preference?.escalationCallId ?? 0),
      },
    ],
    leadJourney: {
      channelId: Number(journey?.channelId ?? 0),
      sourceIds: Array.isArray(journey?.sourceIds) ? journey.sourceIds.map(Number) : [],
      leadStatusMasterId: Number(journey?.leadStatusMasterId ?? 0),
      subStatusId: Number(journey?.subStatusId ?? 0),
      leadOwnerId: Number(journey?.leadOwnerId) || fallbackOwnerId,
      sendEmail: Boolean(journey?.sendEmail),
      sendSms: Boolean(journey?.sendSms),
      enquiredForId: Number(journey?.enquiredForId ?? basic?.enquiredForId ?? 0),
      notes: journey?.notes ?? '',
      uniqueSourceId: Number(journey?.uniqueSourceId ?? 0),
      campaignId: null,
      nextActionAt: journey?.nextActionAt ?? new Date().toISOString(),
    },
    leadDocuments: Array.isArray(lead?.leadDocuments) ? lead.leadDocuments : [],
    submittedDocumentTypeIds,
    optionFile,
    initialOptionDocId,
  };
}
