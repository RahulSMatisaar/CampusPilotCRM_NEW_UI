import type { LeadFormState } from '../types/leadForm';

/**
 * Program-to-academic-field rules supplied by the user, translated from the
 * source mapping keys to the field names actually stored by this app.
 * Unknown program names intentionally fall back to showing every field.
 */
export type AcademicFieldKey =
  | 'tenthPercentage'
  | 'twelthPercentage'
  | 'diplomaPercentage'
  | 'graduationPercentage'
  | 'hscPcmTotal'
  | 'hscPmsTotal'
  | 'jeeScore'
  | 'cetPcmScore'
  | 'diplomaStreamId'
  | 'entranceExamId'
  | 'entranceExamPercentile'
  | 'lastInstitute';

const F = {
  tenth: 'tenthPercentage',
  hsc: 'twelthPercentage',
  diploma: 'diplomaPercentage',
  graduation: 'graduationPercentage',
  pcm: 'hscPcmTotal',
  pcb: 'hscPmsTotal',
  jee: 'jeeScore',
  cet: 'cetPcmScore',
  diplomaStream: 'diplomaStreamId',
  entranceExam: 'entranceExamId',
  percentile: 'entranceExamPercentile',
  lastInstitute: 'lastInstitute',
} as const satisfies Record<string, AcademicFieldKey>;

const COMMON = [F.lastInstitute] as const;
const RULES: Array<{ names: string[]; fields: AcademicFieldKey[] }> = [
  { names: ['Diploma (Engineering)', 'Diploma - 1st year', 'Diploma 1st year'], fields: [F.tenth, ...COMMON] },
  { names: ['Diploma (Engineering)(Direct second year)', 'Diploma (Engineering) (Direct second year)', 'Diploma - Direct 2nd year (HSC/ITI entry)', 'Diploma Direct 2nd year', 'Diploma Direct Second Year'], fields: [F.tenth, F.hsc, ...COMMON] },
  { names: ['Undergraduate (B.Tech)', 'B.Tech - 1st year', 'B.Tech 1st year', 'BTech 1st year'], fields: [F.tenth, F.hsc, F.pcm, F.jee, F.cet, ...COMMON] },
  { names: ['Undergraduate (B.Tech)(Direct second year)', 'Undergraduate (B.Tech) (Direct second year)', 'B.Tech - Direct 2nd year (Diploma entry)', 'B.Tech Direct 2nd year', 'BTech Direct Second Year'], fields: [F.tenth, F.hsc, F.diploma, F.diplomaStream, ...COMMON] },
  { names: ['Postgraduate (M.Tech)', 'Postgraduate (MTech)', 'M.Tech', 'MTech'], fields: [F.tenth, F.hsc, F.graduation, F.entranceExam, F.percentile, ...COMMON] },
  { names: ['Postgraduate (Management)', 'MBA', 'MCA'], fields: [F.tenth, F.hsc, F.graduation, F.entranceExam, F.percentile, ...COMMON] },
  { names: ['Postgraduate (Management)(MCA Integrated)', 'Postgraduate (Management) (MCA Integrated)', 'MCA Integrated', 'MCA-Integrated'], fields: [F.tenth, F.hsc, F.pcm, F.entranceExam, F.percentile, ...COMMON] },
  { names: ['Vocational (ITI)', 'ITI'], fields: [F.tenth, ...COMMON] },
  { names: ['Higher Secondary (11th & 12th)', 'Higher Secondary (11th and 12th)', 'Jr. College (Science/Commerce)', 'Jr. College', 'Junior College'], fields: [F.tenth, ...COMMON] },
  { names: ['Advanced Short Term Diploma', 'Advanced Diploma in Industrial Safety', 'ADIS'], fields: [F.tenth, F.hsc, F.diploma, F.graduation, F.diplomaStream, ...COMMON] },
];

export const normalizeProgramName = (value: unknown): string =>
  typeof value === 'string' ? value.toLowerCase().replace(/[^a-z0-9]/g, '') : '';

const INDEX = new Map<string, Set<AcademicFieldKey>>();
RULES.forEach(({ names, fields }) => names.forEach(name => INDEX.set(normalizeProgramName(name), new Set(fields))));

export const getApplicableAcademicFields = (programName: unknown): Set<AcademicFieldKey> | null => {
  const key = normalizeProgramName(programName);
  if (!key) return null;

  if (INDEX.has(key)) {
    return INDEX.get(key) ?? null;
  }

  for (const [mappedKey, fields] of INDEX.entries()) {
    if (key.includes(mappedKey) || mappedKey.includes(key)) {
      return fields;
    }
  }

  return null;
};

export const getAcademicProgramName = (
  form: LeadFormState,
  dropdowns: Record<string, any>,
): string => {
  if (form.programName) return form.programName;
  const selectedId = form.preferences?.[0]?.programIds?.[0];
  if (selectedId === undefined || selectedId === null || Number(selectedId) === 0) return '';
  const rows = dropdowns?.Program?.data ?? [];
  const match = rows.find((item: any) => String(item?.id ?? item?.Id) === String(selectedId));
  return String(match?.name ?? match?.Name ?? '');
};

export const isAcademicFieldVisible = (
  field: AcademicFieldKey,
  programName: string,
): boolean => getApplicableAcademicFields(programName)?.has(field) ?? true;

export const ACADEMIC_FORM_FIELDS: AcademicFieldKey[] = [
  'tenthPercentage', 'twelthPercentage', 'diplomaPercentage', 'graduationPercentage',
  'hscPcmTotal', 'hscPmsTotal', 'jeeScore', 'cetPcmScore', 'diplomaStreamId',
  'entranceExamId', 'entranceExamPercentile', 'lastInstitute',
];

export const RESETTABLE_ACADEMIC_FIELDS: AcademicFieldKey[] = [
  'tenthPercentage', 'twelthPercentage', 'diplomaPercentage', 'graduationPercentage',
  'hscPcmTotal', 'hscPmsTotal', 'jeeScore', 'cetPcmScore', 'diplomaStreamId',
  'entranceExamId', 'entranceExamPercentile',
];

export const getAcademicResetPatchForProgram = (
  newProgramName: string,
): Partial<LeadFormState['academic']> => {
  const newFields = getApplicableAcademicFields(newProgramName);
  if (!newFields) return {};

  const patch: Partial<LeadFormState['academic']> = {};
  RESETTABLE_ACADEMIC_FIELDS.forEach((field) => {
    if (!newFields.has(field)) {
      if (field === 'jeeScore') {
        patch.jeeAttemptStatus = '';
        patch.jeeScore = null;
      } else {
        (patch as any)[field] = null;
      }
    }
  });
  return patch;
};
