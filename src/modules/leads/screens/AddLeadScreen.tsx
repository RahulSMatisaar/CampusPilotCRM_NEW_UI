import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Text,
  ActivityIndicator,
} from 'react-native';

import { useNavigation, useRoute } from '@react-navigation/native';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { showToast } from '../../../components/Toast';
import EditLeadHeader from '../components/EditLeadHeader';
import EditLeadTabs from '../components/EditLeadTabs';
import StudentDetailsTab from '../components/StudentDetailsTab';
import AcademicDetailsTab from '../components/AcademicDetailsTab';
import DocumentDetailsTab from '../components/DocumentDetailsTab';
import { LeadFormCardSkeleton } from '../../../components/skeleton';

import {
  createLead,
  getLeadDropdowns,
  DropdownResponse,
  CreateLeadPayload,
} from '../../../api/leadApi';

import { LeadFormState } from '../types/leadForm';
import { store } from '../../../store';
import { validateEmail } from '../../../utils/emailValidation';

const TAB_ORDER = ['student', 'academic', 'documents'];

const initialForm: LeadFormState = {
  studentName: '',
  studentMobile: '',
  parentMobile: '',
  email: '',

  stateId: 0,
  cityId: 0,
  districtId: 0,
  talukaId: 0,
  casteId: 0,
  gender: 0,

  remarks: '',

  academic: {
    tenthPercentage: 0,
    twelthPercentage: 0,
    diplomaPercentage: 0,
    graduationPercentage: 0,
    hscPcmTotal: 0,
    hscPmsTotal: 0,
    jeeScore: 0,
    cetPcmScore: 0,
    diplomaStreamId: 0,
    entranceExamId: 0,
    entranceExamPercentile: 0,
    lastInstitute: '',
    comment: '',
  },

  preferences: [
    {
      preferenceId: '',
      courseId: 0,
      programIds: [],
      shiftId: 0,
      admissionTypeId: 0,
      admissionCategoryId: 0,
      escalationCallId: 0,
    },
  ],

  leadJourney: {
    channelId: 0,
    sourceIds: [],
    leadStatusMasterId: 0,
    subStatusId: 0,
    leadOwnerId: 0,
    sendEmail: false,
    sendSms: false,
    enquiredForId: 0,
    notes: '',
    uniqueSourceId: 0,
    nextActionAt: new Date().toISOString(),
  },

  leadDocuments: [],

  submittedDocumentTypeIds: [],
};

const NAME_REGEX = /^[a-zA-Z\s.'-]+$/;
const MOBILE_REGEX = /^\d{10}$/;
// EMAIL_REGEX removed — using validateEmail() from utils

/* =========================================================
   VALIDATION — MATCHES WEB (only these are required)
   Student: name, mobile and preferred course required; email/parent mobile checked only when provided
   Academic: percentages 0–100, scores 0–999
   Documents: nothing required
========================================================= */

const getStudentStepError = (form: LeadFormState): string | null => {
  const name = (form.studentName || '').trim();
  if (!name) return 'Student Name is required.';
  if (/^\d/.test(name)) return 'Student Name cannot start with a number.';
  if (/\d/.test(name)) return 'Student Name cannot contain numbers.';
  if (!NAME_REGEX.test(name))
    return 'Student Name should only contain alphabetic characters.';

  const mobile = (form.studentMobile || '').trim();
  if (!mobile) return 'Student Mobile Number is required.';
  if (!MOBILE_REGEX.test(mobile))
    return 'Student Mobile must be a valid 10-digit number.';

  const parentMobile = (form.parentMobile || '').trim();
  if (parentMobile && !/^\d{10}$/.test(parentMobile))
    return 'Parent mobile must be a valid 10-digit number.';

  // ─── STRICT EMAIL VALIDATION ───
  const email = (form.email || '').trim();
  if (email) {
    const emailError = validateEmail(email);
    if (emailError) return emailError;
  }

  const courseId = form.preferences?.[0]?.courseId ?? 0;
  if (!courseId)
    return 'Preferred Course is required. Please select a course.';

  if (!form.leadJourney?.leadStatusMasterId)
    return 'Lead Status is required. Please select a status.';
  if (!form.leadJourney?.subStatusId)
    return 'Sub-status is required. Please select a sub-status.';

  return null;
};

const isStudentStepValid = (form: LeadFormState): boolean =>
  getStudentStepError(form) === null;

const getAcademicStepIssue = (form: LeadFormState): { field: string; message: string } | null => {
  const a = form.academic;
  const fields: Array<{ field: string; label: string; value: number | null | undefined; type: 'percent' | 'score' }> = [
    { field: 'tenthPercentage', label: '10th Percentage', value: a.tenthPercentage, type: 'percent' },
    { field: 'twelthPercentage', label: 'HSC Percentage', value: a.twelthPercentage, type: 'percent' },
    { field: 'diplomaPercentage', label: 'Diploma Percentage', value: a.diplomaPercentage, type: 'percent' },
    { field: 'graduationPercentage', label: 'Graduation Percentage', value: a.graduationPercentage, type: 'percent' },
    { field: 'hscPcmTotal', label: 'HSC PCM Total', value: a.hscPcmTotal, type: 'score' },
    { field: 'hscPmsTotal', label: 'HSC PMS Total', value: a.hscPmsTotal, type: 'score' },
    { field: 'jeeScore', label: 'JEE Score', value: a.jeeScore, type: 'score' },
    { field: 'cetPcmScore', label: 'CET PCM Score', value: a.cetPcmScore, type: 'score' },
    { field: 'entranceExamPercentile', label: 'Entrance Exam Percentile', value: a.entranceExamPercentile, type: 'percent' },
  ];

  for (const item of fields) {
    const value = item.value;
    if (value === null || value === undefined || value === 0) continue;
    if (!Number.isFinite(value))
      return { field: item.field, message: `${item.label} must be a valid number.` };
    if (value < 0)
      return { field: item.field, message: `${item.label} cannot be negative.` };
    if (item.type === 'percent' && value > 100)
      return { field: item.field, message: `${item.label} must be between 0 and 100%.` };
    if (item.type === 'percent' && String(value).includes('.') && String(value).split('.')[1].length > 2)
      return { field: item.field, message: `${item.label} can have at most 2 decimal places.` };
    if (item.type === 'score' && value > 999)
      return { field: item.field, message: `${item.label} must be 999 or less.` };
  }
  const percentile = a.entranceExamPercentile;
  if (percentile !== null && percentile !== undefined && percentile > 100)
    return { field: 'entranceExamPercentile', message: 'Entrance Exam Percentile must be between 0 and 100%.' };
  return null;
};

const isAcademicStepValid = (form: LeadFormState): boolean =>
  getAcademicStepIssue(form) === null;

const isDocumentsStepValid = (_form: LeadFormState): boolean => true;

export default function AddLeadScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();

  const [activeTab, setActiveTab] = useState('student');
  const loggedInUserId = Number(store.getState().auth.user?.loginId) || 0;
  const scrollViewRef = useRef<ScrollView | null>(null);
  const preferredCourseOffset = useRef<number | null>(null);
  const subStatusOffset = useRef<number | null>(null);
  const statusOffset = useRef<number | null>(null);
  const studentFieldOffsets = useRef<Record<string, number>>({});
  const academicFieldOffsets = useRef<Record<string, number>>({});

  const [form, setForm] = useState<LeadFormState>(() => {
    const routeCourseId = route.params?.courseId ? Number(route.params.courseId) : 0;
    return {
      ...initialForm,
      leadJourney: {
        ...initialForm.leadJourney,
        leadOwnerId: loggedInUserId,
      },
      studentName: route.params?.name ?? '',
      studentMobile: route.params?.phone ?? '',
      email: route.params?.email ?? '',
      preferences: initialForm.preferences.map((p, idx) =>
        idx === 0 && routeCourseId > 0 ? { ...p, courseId: routeCourseId } : p,
      ),
    };
  });

  const [dropdowns, setDropdowns] = useState<DropdownResponse>({});
  const [loadingDropdowns, setLoadingDropdowns] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showValidationErrors, setShowValidationErrors] = useState(false);

  useEffect(() => {
    loadDropdowns();
  }, []);

  const loadDropdowns = async () => {
    try {
      setLoadingDropdowns(true);
      const response = await getLeadDropdowns();
      setDropdowns(response);
    } catch (error: any) {
      console.error('GetMultiple dropdown error:', error);
      showToast('Unable to load lead dropdown data.');
    } finally {
      setLoadingDropdowns(false);
    }
  };

  const updateForm = (patch: Partial<LeadFormState>) => {
    setForm((previous) => ({ ...previous, ...patch }));
  };

  const updateAcademic = (patch: Partial<LeadFormState['academic']>) => {
    setForm((previous) => ({
      ...previous,
      academic: { ...previous.academic, ...patch },
    }));
  };

  const updateJourney = (patch: Partial<LeadFormState['leadJourney']>) => {
    setForm((previous) => ({
      ...previous,
      leadJourney: { ...previous.leadJourney, ...patch },
    }));
  };

  const updatePreference = (
    patch: Partial<LeadFormState['preferences'][0]>,
  ) => {
    setForm((previous) => ({
      ...previous,
      preferences: [{ ...previous.preferences[0], ...patch }],
    }));
  };

  const updateDocuments = (ids: number[]) => {
    setForm((previous) => ({
      ...previous,
      submittedDocumentTypeIds: ids,
    }));
  };

  const studentStepValid = isStudentStepValid(form);
  const academicStepValid = isAcademicStepValid(form);
  const documentsStepValid = isDocumentsStepValid(form);

  const currentStepValid = (() => {
    if (activeTab === 'student') return studentStepValid;
    if (activeTab === 'academic') return academicStepValid;
    if (activeTab === 'documents') return documentsStepValid;
    return false;
  })();

  const isLastStep = activeTab === 'documents';
  const canPress = studentStepValid && academicStepValid;

  const lockedTabs = [
    ...(!studentStepValid ? ['academic', 'documents'] : []),
    ...(studentStepValid && !academicStepValid ? ['documents'] : []),
  ];

  const scrollToPreferredCourse = () => {
    const offset = preferredCourseOffset.current;
    if (offset === null) return;
    requestAnimationFrame(() => {
      scrollViewRef.current?.scrollTo({
        y: Math.max(0, offset - 12),
        animated: true,
      });
    });
  };

  const scrollToStatus = () => {
    const offset = statusOffset.current;
    if (offset === null) return;
    requestAnimationFrame(() => {
      scrollViewRef.current?.scrollTo({
        y: Math.max(0, offset - 12),
        animated: true,
      });
    });
  };

  const scrollToSubStatus = () => {
    const offset = subStatusOffset.current;
    if (offset === null) return;
    requestAnimationFrame(() => {
      scrollViewRef.current?.scrollTo({
        y: Math.max(0, offset - 12),
        animated: true,
      });
    });
  };

  const scrollToStudentField = (field: string) => {
    const offset = studentFieldOffsets.current[field];
    if (offset === undefined) return;
    requestAnimationFrame(() =>
      scrollViewRef.current?.scrollTo({ y: Math.max(0, offset - 12), animated: true }),
    );
  };

  const scrollToAcademicField = (field: string) => {
    const offset = academicFieldOffsets.current[field];
    if (offset === undefined) return;
    requestAnimationFrame(() =>
      scrollViewRef.current?.scrollTo({ y: Math.max(0, offset - 12), animated: true }),
    );
  };

  const handleInvalidStudentStep = () => {
    setShowValidationErrors(true);
    setActiveTab('student');
    const message = getStudentStepError(form);
    if (message) showToast(message);

    // Route scroll based on which field failed.
    if (message?.startsWith('Preferred Course is required.')) {
      scrollToPreferredCourse();
    } else if (message?.startsWith('Lead Status is required.')) {
      scrollToStatus();
    } else if (message?.startsWith('Sub-status is required.')) {
      scrollToSubStatus();
    } else if (message?.startsWith('Student Name')) {
      scrollToStudentField('studentName');
    } else if (message?.startsWith('Student Mobile')) {
      scrollToStudentField('studentMobile');
    } else if (message?.startsWith('Parent mobile')) {
      scrollToStudentField('parentMobile');
    } else if (validateEmail(form.email.trim())) {
      // Any email validation message from validateEmail() → scroll to email field.
      scrollToStudentField('email');
    }
  };

  const handleContinue = () => {
    if (!currentStepValid) {
      if (activeTab === 'student') {
        handleInvalidStudentStep();
      } else if (activeTab === 'academic') {
        setShowValidationErrors(true);
        const issue = getAcademicStepIssue(form);
        if (issue) {
          showToast(issue.message);
          scrollToAcademicField(issue.field);
        }
      }
      return;
    }

    const idx = TAB_ORDER.indexOf(activeTab);
    if (idx < TAB_ORDER.length - 1) {
      setActiveTab(TAB_ORDER[idx + 1]);
    }
  };

  const handleCreateLead = async () => {
    setShowValidationErrors(true);
    if (!studentStepValid) {
      handleInvalidStudentStep();
      return;
    }
    if (!academicStepValid) {
      setShowValidationErrors(true);
      setActiveTab('academic');
      const issue = getAcademicStepIssue(form);
      if (issue) {
        showToast(issue.message);
        scrollToAcademicField(issue.field);
      }
      return;
    }

    try {
      setSaving(true);

      const cleanAcademic = {
        tenthPercentage: form.academic.tenthPercentage || null,
        twelthPercentage: form.academic.twelthPercentage || null,
        diplomaPercentage: form.academic.diplomaPercentage || null,
        graduationPercentage: form.academic.graduationPercentage || null,
        hscPcmTotal: form.academic.hscPcmTotal || null,
        hscPmsTotal: form.academic.hscPmsTotal || null,
        jeeScore: form.academic.jeeScore || null,
        cetPcmScore: form.academic.cetPcmScore || null,
        diplomaStreamId: form.academic.diplomaStreamId || null,
        entranceExamId: form.academic.entranceExamId || null,
        entranceExamPercentile:
          form.academic.entranceExamPercentile || null,
        lastInstitute: form.academic.lastInstitute || '',
        comment: form.academic.comment || '',
      };

      const cleanPreferences = form.preferences.map((p) => ({
        preferenceId: null,
        courseId: p.courseId,
        programIds: p.programIds ?? [],
        shiftId: p.shiftId || null,
        admissionTypeId: p.admissionTypeId || null,
        admissionCategoryId: p.admissionCategoryId || null,
        escalationCallId: p.escalationCallId || null,
      }));

      const payload: CreateLeadPayload = {
        studentName: form.studentName.trim(),
        studentMobile: form.studentMobile.trim(),
        parentMobile: form.parentMobile.trim(),
        email: form.email.trim().toLowerCase(),

        stateId: form.stateId || (null as any),
        cityId: form.cityId || (null as any),
        districtId: form.districtId || (null as any),
        talukaId: form.talukaId || (null as any),
        casteId: form.casteId || (null as any),
        gender: form.gender || (null as any),
        remarks: form.remarks.trim(),

        academic: cleanAcademic as any,
        preferences: cleanPreferences as any,

        leadJourney: {
          ...form.leadJourney,
          channelId: form.leadJourney.channelId || null,
          sourceIds: form.leadJourney.sourceIds ?? [],
          leadStatusMasterId: form.leadJourney.leadStatusMasterId || 23,
          subStatusId: form.leadJourney.subStatusId || 2,
          leadOwnerId: form.leadJourney.leadOwnerId || loggedInUserId,
          uniqueSourceId: form.leadJourney.uniqueSourceId || null,
          enquiredForId: form.leadJourney.enquiredForId || null,
          nextActionAt: null,
        } as any,

        leadDocuments: form.leadDocuments,
        submittedDocumentTypeIds: form.submittedDocumentTypeIds,
      };

      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('📋 [AddLeadScreen] CREATING LEAD - STATUS & SUBSTATUS:');
      console.log('  » Status (leadStatusMasterId):', payload.leadJourney.leadStatusMasterId);
      console.log('  » SubStatus (subStatusId):', payload.leadJourney.subStatusId);
      console.log('  » Lead Owner (leadOwnerId):', payload.leadJourney.leadOwnerId);
      console.log('  » Channel (channelId):', payload.leadJourney.channelId);
      console.log('  » Sources (sourceIds):', payload.leadJourney.sourceIds);
      console.log('  » Entire leadJourney payload:', JSON.stringify(payload.leadJourney, null, 2));
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

      await createLead(payload);

      showToast('Lead created successfully.');
      setTimeout(() => navigation.goBack(), 2000);
    } catch (error: any) {
      console.error('❌ [AddLeadScreen] Create lead error:', {
        error: error?.response?.data || error,
        sentStatusId: form.leadJourney?.leadStatusMasterId || 23,
        sentSubStatusId: form.leadJourney?.subStatusId || 2,
      });
      const message =
        error?.response?.data?.message ||
        error?.response?.data?.error ||
        'Unable to create lead.';
      showToast(message);
    } finally {
      setSaving(false);
    }
  };

  const handleLockedTabPress = () => {
    if (!studentStepValid) {
      handleInvalidStudentStep();
      return;
    }
    setShowValidationErrors(true);
    setActiveTab('academic');
    const issue = getAcademicStepIssue(form);
    if (issue) {
      showToast(issue.message);
      scrollToAcademicField(issue.field);
    }
  };

  const handlePrimaryAction = () => {
    if (isLastStep) {
      handleCreateLead();
    } else {
      handleContinue();
    }
  };

  return (
    <View style={styles.container}>
      {/* Header draft/save shortcut disabled; use the form's main action instead. */}
      <EditLeadHeader title="Add Lead" showSaveIcon={false} />

      <View style={styles.tabWrapper}>
        <EditLeadTabs
          activeTab={activeTab}
          onChange={setActiveTab}
          lockedTabs={lockedTabs}
          onLockedPress={handleLockedTabPress}
        />
      </View>

      {loadingDropdowns ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <LeadFormCardSkeleton />
        </ScrollView>
      ) : (
        <ScrollView
          ref={scrollViewRef}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
        >
          {activeTab === 'student' && (
            <StudentDetailsTab
              form={form}
              dropdowns={dropdowns}
              updateForm={updateForm}
              updateJourney={updateJourney}
              updatePreference={updatePreference}
              showValidationErrors={showValidationErrors}
              onStatusLayout={(y) => {
                statusOffset.current = y;
              }}
              onPreferredCourseLayout={(y) => {
                preferredCourseOffset.current = y;
              }}
              onSubStatusLayout={(y) => {
                subStatusOffset.current = y;
              }}
              onStudentFieldLayout={(field, y) => {
                studentFieldOffsets.current[field] = y;
              }}
            />
          )}

          {activeTab === 'academic' && (
            <AcademicDetailsTab
              form={form}
              dropdowns={dropdowns}
              updateAcademic={updateAcademic}
              showValidationErrors={showValidationErrors}
              onAcademicFieldLayout={(field, y) => {
                academicFieldOffsets.current[field] = y;
              }}
            />
          )}

          {activeTab === 'documents' && (
            <DocumentDetailsTab
              form={form}
              dropdowns={dropdowns}
              updateDocuments={updateDocuments}
              updateForm={updateForm}
            />
          )}
        </ScrollView>
      )}

      <View
        style={[
          styles.footer,
          { paddingBottom: Math.max(insets.bottom, 16) + 12 },
        ]}
      >
        <TouchableOpacity
          style={[
            styles.saveButton,
            (!canPress || saving) && styles.disabledButton,
          ]}
          onPress={handlePrimaryAction}
          disabled={saving || loadingDropdowns}
          activeOpacity={0.85}
        >
          {saving ? (
            <>
              <ActivityIndicator color="#FFFFFF" />
              <Text style={styles.savingText}>
                Creating Lead...
              </Text>
            </>
          ) : (
            <>
              <View style={styles.plusCircle}>
                <Text style={styles.plusText}>
                  {isLastStep ? '+' : '→'}
                </Text>
              </View>

              <View style={styles.saveTextContainer}>
                <Text style={styles.saveButtonText}>
                  {isLastStep ? 'Add Lead' : 'Continue'}
                </Text>

                <Text style={styles.saveButtonSubtext}>
                  {isLastStep
                    ? 'Create new lead'
                    : 'Next step'}
                </Text>
              </View>
            </>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F9FA' },

  tabWrapper: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingTop: 6,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF1F2',
  },

  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 25,
  },

  loader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 30,
    backgroundColor: '#F7F9FA',
  },

  loaderCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingVertical: 30,
    paddingHorizontal: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ECEFF1',
  },

  loaderIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#EEF0FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 13,
  },

  loadingTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#20282D',
  },

  loadingText: {
    marginTop: 5,
    fontSize: 12,
    color: '#8A949A',
    textAlign: 'center',
  },

  footer: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#E9ECEE',
  },

  saveButton: {
    minHeight: 58,
    backgroundColor: '#596AF0',
    borderRadius: 17,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    shadowColor: '#596AF0',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },

  disabledButton: { opacity: 0.5 },

  plusCircle: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  plusText: {
    color: '#FFFFFF',
    fontSize: 20,
    lineHeight: 24,
    fontWeight: '600',
  },

  saveTextContainer: { alignItems: 'flex-start' },

  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },

  saveButtonSubtext: {
    marginTop: 2,
    color: 'rgba(255,255,255,0.72)',
    fontSize: 10,
  },

  savingText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    marginLeft: 9,
  },
});