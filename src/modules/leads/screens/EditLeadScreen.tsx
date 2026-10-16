import React, { useEffect, useRef, useState } from 'react';

import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Text,
  ActivityIndicator,
} from 'react-native';

import {
  useNavigation,
  useRoute,
} from '@react-navigation/native';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { showToast } from '../../../components/Toast';

import EditLeadHeader from '../components/EditLeadHeader';
import EditLeadTabs from '../components/EditLeadTabs';
import StudentDetailsTab from '../components/StudentDetailsTab';
import AcademicDetailsTab from '../components/AcademicDetailsTab';
import DocumentDetailsTab from '../components/DocumentDetailsTab';

import {
  getLeadById,
  getLeadDropdowns,
  updateLead,
  DropdownResponse,
  UpdateLeadPayload,
} from '../../../api/leadApi';

import { LeadFormState } from '../types/leadForm';
import { store } from '../../../store';

const TAB_ORDER = ['student', 'academic', 'documents'];

const createPreferenceId = () =>
  `${Date.now()}-${Math.random().toString(16).slice(2)}`;

const emptyForm: LeadFormState = {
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
      preferenceId: createPreferenceId(),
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
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/* ---- VALIDATION (matches web) ---- */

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

  const email = (form.email || '').trim();
  if (email && !EMAIL_REGEX.test(email))
    return 'Please enter a valid email address.';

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

export default function EditLeadScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();

  const leadId = route.params?.leadId;

  const [activeTab, setActiveTab] = useState('student');
  const loggedInUserId = Number(store.getState().auth.user?.loginId) || 0;
  const scrollViewRef = useRef<ScrollView | null>(null);
  const preferredCourseOffset = useRef<number | null>(null);
  const subStatusOffset = useRef<number | null>(null);
  const statusOffset = useRef<number | null>(null);
  const studentFieldOffsets = useRef<Record<string, number>>({});
  const academicFieldOffsets = useRef<Record<string, number>>({});
  const [form, setForm] = useState<LeadFormState>(emptyForm);
  const [dropdowns, setDropdowns] = useState<DropdownResponse>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showValidationErrors, setShowValidationErrors] = useState(false);

  useEffect(() => {
    if (leadId) {
      loadScreen();
    }
  }, [leadId]);

  const loadScreen = async () => {
    try {
      setLoading(true);

      const [leadResponse, dropdownResponse] = await Promise.all([
        getLeadById(String(leadId)),
        getLeadDropdowns(),
      ]);

      setDropdowns(dropdownResponse);

      const apiLead = leadResponse.data?.data ?? leadResponse.data;

      console.log('EDIT LEAD RESPONSE:', JSON.stringify(apiLead, null, 2));

      setForm(mapApiLeadToForm(apiLead));
    } catch (error: any) {
      console.error('Load edit lead error:', error?.response?.data || error);
      showToast('Unable to load lead details.');
      setTimeout(() => navigation.goBack(), 2000);
    } finally {
      setLoading(false);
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
    } else if (message?.startsWith('Please enter a valid email')) {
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

  const handleUpdate = async () => {
    setShowValidationErrors(true);
    if (!leadId) {
      showToast('Lead ID is missing.');
      return;
    }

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

      const payload: any = {
        id: leadId,
        submitDraft: false,
        leadBasic: {
          studentName: form.studentName.trim(),
          studentMobile: form.studentMobile.trim(),
          parentMobile: form.parentMobile.trim(),
          email: form.email.trim(),
          stateId: form.stateId || null,
          cityId: form.cityId || null,
          districtId: form.districtId || null,
          talukaId: form.talukaId || null,
          gender: form.gender || null,
          remarks: form.remarks.trim(),
          casteId: form.casteId || null,
        },
        academic: {
          ...form.academic,
          diplomaStreamId: form.academic.diplomaStreamId || null,
          entranceExamId: form.academic.entranceExamId || null,
          entranceExamPercentile:
            form.academic.entranceExamPercentile || null,
        },
        preferences: form.preferences.map((p) => ({
          ...p,
          shiftId: p.shiftId || null,
          admissionTypeId: p.admissionTypeId || null,
          admissionCategoryId: p.admissionCategoryId || null,
          escalationCallId: p.escalationCallId || null,
        })),
        leadJourney: {
          ...form.leadJourney,
          channelId: form.leadJourney.channelId || null,
          enquiredForId: form.leadJourney.enquiredForId || null,
          uniqueSourceId: form.leadJourney.uniqueSourceId || null,
          leadOwnerId: form.leadJourney.leadOwnerId || loggedInUserId,
          leadStatusMasterId: form.leadJourney.leadStatusMasterId || 23,
          subStatusId: form.leadJourney.subStatusId || 2,
          nextActionAt: null,
        },
        leadDocuments: form.leadDocuments,
        submittedDocumentTypeIds: form.submittedDocumentTypeIds,
      };

      console.log('UPDATE LEAD PAYLOAD:', JSON.stringify(payload, null, 2));

      await updateLead(String(leadId), payload);

      showToast('Lead updated successfully.');
      setTimeout(() => navigation.goBack(), 2000);
    } catch (error: any) {
      console.error('Update lead error:', error?.response?.data || error);
      const message =
        error?.response?.data?.message ||
        error?.response?.data?.error ||
        'Unable to update lead.';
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
      handleUpdate();
    } else {
      handleContinue();
    }
  };

  if (loading) {
    return (
      <View style={styles.loader}>
        <View style={styles.loadingCard}>
          <View style={styles.loadingIcon}>
            <MaterialIcons name="edit-note" size={27} color="#596AF0" />
          </View>

          <ActivityIndicator size="small" color="#596AF0" />

          <Text style={styles.loadingTitle}>Loading lead</Text>
          <Text style={styles.loadingText}>Preparing lead details...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header draft/save shortcut disabled; use the form's main action instead. */}
      <EditLeadHeader title="Edit Lead" showSaveIcon={false} />

      <View style={styles.tabsWrapper}>
        <EditLeadTabs
          activeTab={activeTab}
          onChange={setActiveTab}
          lockedTabs={lockedTabs}
          onLockedPress={handleLockedTabPress}
        />
      </View>

      <ScrollView
        ref={scrollViewRef}
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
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

      <View
        style={[
          styles.footer,
          { paddingBottom: Math.max(insets.bottom, 14) },
        ]}
      >
        <TouchableOpacity
          style={[
            styles.saveButton,
            (!canPress || saving) && styles.disabledButton,
          ]}
          onPress={handlePrimaryAction}
          disabled={saving}
          activeOpacity={0.85}
        >
          {saving ? (
            <>
              <ActivityIndicator color="#FFFFFF" size="small" />
              <Text style={styles.savingText}>Saving...</Text>
            </>
          ) : (
            <>
              <MaterialIcons
                name={isLastStep ? 'check-circle-outline' : 'arrow-forward'}
                size={20}
                color="#FFFFFF"
              />
              <Text style={styles.saveButtonText}>
                {isLastStep ? 'Edit Lead' : 'Continue'}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

function mapApiLeadToForm(lead: any): LeadFormState {
  const preference = lead?.preferences?.[0];
  const academic = lead?.academic || {};
  const journey = lead?.leadJourney || {};

  return {
    studentName: lead?.studentName ?? '',
    studentMobile: lead?.studentMobile ?? '',
    parentMobile: lead?.parentMobile ?? '',
    email: lead?.email ?? '',

    stateId: Number(lead?.stateId ?? 0),
    cityId: Number(lead?.cityId ?? 0),
    districtId: Number(lead?.districtId ?? 0),
    talukaId: Number(lead?.talukaId ?? 0),
    casteId: Number(lead?.casteId ?? 0),
    gender: Number(lead?.genderId ?? lead?.gender ?? 0),

    remarks: lead?.remarks ?? '',

    academic: {
      tenthPercentage: Number(academic.tenthPercentage ?? 0),
      twelthPercentage: Number(academic.twelthPercentage ?? 0),
      diplomaPercentage: Number(academic.diplomaPercentage ?? 0),
      graduationPercentage: Number(academic.graduationPercentage ?? 0),
      hscPcmTotal: Number(academic.hscPcmTotal ?? 0),
      hscPmsTotal: Number(academic.hscPmsTotal ?? 0),
      jeeScore: Number(academic.jeeScore ?? 0),
      cetPcmScore: Number(academic.cetPcmScore ?? 0),
      diplomaStreamId: Number(academic.diplomaStreamId ?? 0),
      entranceExamId: Number(academic.entranceExamId ?? 0),
      entranceExamPercentile: Number(academic.entranceExamPercentile ?? 0),
      lastInstitute: academic.lastInstitute ?? '',
      comment: academic.comment ?? '',
    },

    preferences: [
      {
        preferenceId: preference?.preferenceId ?? createPreferenceId(),
        courseId: Number(preference?.courseId ?? 0),
        programIds: Array.isArray(preference?.programIds)
          ? preference.programIds.map(Number)
          : [],
        shiftId: Number(preference?.shiftId ?? 0),
        admissionTypeId: Number(preference?.admissionTypeId ?? 0),
        admissionCategoryId: Number(preference?.admissionCategoryId ?? 0),
        escalationCallId: Number(preference?.escalationCallId ?? 0),
      },
    ],

    leadJourney: {
      channelId: Number(journey?.channelId ?? 0),
      sourceIds: Array.isArray(journey?.sourceIds)
        ? journey.sourceIds.map(Number)
        : [],
      leadStatusMasterId: Number(journey?.leadStatusMasterId ?? 0),
      subStatusId: Number(journey?.subStatusId ?? 0),
      leadOwnerId: Number(journey?.leadOwnerId) || Number(store.getState().auth.user?.loginId) || 0,
      sendEmail: Boolean(journey?.sendEmail),
      sendSms: Boolean(journey?.sendSms),
      enquiredForId: Number(journey?.enquiredForId ?? 0),
      notes: journey?.notes ?? '',
      uniqueSourceId: Number(journey?.uniqueSourceId ?? 0),
      nextActionAt: journey?.nextActionAt ?? new Date().toISOString(),
    },

    leadDocuments: Array.isArray(lead?.leadDocuments) ? lead.leadDocuments : [],

    submittedDocumentTypeIds: Array.isArray(lead?.submittedDocumentTypeIds)
      ? lead.submittedDocumentTypeIds.map(Number)
      : [],
  };
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F7F6' },
  scrollView: { flex: 1 },
  scrollContent: { paddingTop: 8, paddingBottom: 24 },

  tabsWrapper: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E8ECEA',
  },

  loader: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F4F7F6',
  },

  loadingCard: {
    width: '78%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingVertical: 28,
    paddingHorizontal: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5EBE8',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },

  loadingIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: '#EEF0FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },

  loadingTitle: {
    marginTop: 10,
    fontSize: 15,
    fontWeight: '700',
    color: '#29332E',
  },

  loadingText: {
    marginTop: 5,
    fontSize: 10.5,
    color: '#8B958F',
  },

  footer: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingTop: 11,
    borderTopWidth: 1,
    borderTopColor: '#E3E8E5',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.05,
    shadowRadius: 9,
    elevation: 8,
  },

  saveButton: {
    height: 52,
    borderRadius: 14,
    backgroundColor: '#596AF0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#596AF0',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 4,
  },

  disabledButton: { opacity: 0.5 },

  saveButtonText: {
    marginLeft: 8,
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.2,
  },

  savingText: {
    marginLeft: 8,
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
