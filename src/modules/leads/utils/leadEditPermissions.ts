import type { LeadFormState } from '../types/leadForm';

/*
 * Edit Lead permissions.
 *  - Admin: can change every field.
 *  - Counsellor and Reporting Manager: can only fill fields that are blank.
 *    A field that already has a value is locked, and once a blank field has
 *    been filled and saved it is locked too (it has a value the next time the
 *    lead is opened).
 *
 * Lead status, sub-status and lead owner are not part of this rule.
 * The keys below are the names the Edit Lead tabs use.
 */

export type FieldLocks = Record<string, boolean>;

/** True when the field has nothing in it (empty text, 0 / nothing selected, empty list). */
export const isBlankValue = (value: unknown): boolean => {
  if (value === null || value === undefined) return true;
  if (typeof value === 'number') return !Number.isFinite(value) || value === 0;
  if (typeof value === 'string') {
    const text = value.trim();
    return text === '' || text === '-' || text === '--' || text === '\u2014';
  }
  if (Array.isArray(value)) return value.length === 0;
  return false;
};

/**
 * Works out which fields are locked, from the lead as it was when the screen
 * opened. Admins get no locks.
 */
export const buildFieldLocks = (initial: LeadFormState, canEditAll: boolean): FieldLocks => {
  if (canEditAll) return {};

  const preference = initial.preferences?.[0];
  const journey = initial.leadJourney;
  const academic = initial.academic;

  const values: Record<string, unknown> = {
    // Student information
    studentName: initial.studentName,
    studentMobile: initial.studentMobile,
    parentMobile: initial.parentMobile,
    email: initial.email,
    gender: initial.gender,
    casteId: initial.casteId,
    remarks: initial.remarks,

    // Location
    stateId: initial.stateId,
    districtId: initial.districtId,
    talukaId: initial.talukaId,
    cityId: initial.cityId,

    // Course preference
    program: preference?.programIds,
    course: preference?.courseId,
    shiftId: preference?.shiftId,

    // Lead journey (status, sub-status and owner are not locked)
    channelId: journey?.channelId,
    sourceIds: journey?.sourceIds,

    // Academic
    tenthPercentage: academic?.tenthPercentage,
    twelthPercentage: academic?.twelthPercentage,
    diplomaPercentage: academic?.diplomaPercentage,
    graduationPercentage: academic?.graduationPercentage,
    hscPcmTotal: academic?.hscPcmTotal,
    hscPmsTotal: academic?.hscPmsTotal,
    jeeScore: academic?.jeeScore,
    jeeAttemptStatus: academic?.jeeAttemptStatus,
    cetPcmScore: academic?.cetPcmScore,
    entranceExamPercentile: academic?.entranceExamPercentile,
    lastInstitute: academic?.lastInstitute,
    comment: academic?.comment,

    // Documents tab
    admissionCategoryId: preference?.admissionCategoryId,
    admissionTypeId: preference?.admissionTypeId,
    documents: initial.submittedDocumentTypeIds,
    uniqueSourceId: journey?.uniqueSourceId,
  };

  const locks: FieldLocks = {};
  Object.keys(values).forEach((key) => {
    locks[key] = !isBlankValue(values[key]);
  });
  return locks;
};
