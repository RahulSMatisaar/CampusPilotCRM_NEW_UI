import React, { useEffect, useState } from 'react';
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

import {
  createLead,
  getLeadDropdowns,
  DropdownResponse,
  CreateLeadPayload,
  normalizeDropdown,
} from '../../../api/leadApi';

import { LeadFormState } from '../types/leadForm';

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
const MOBILE_REGEX = /^[6-9]\d{9}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const getDropdownOptions = (
  dropdowns: DropdownResponse,
  key: string,
): Array<{ id: number | string }> => {
  try {
    const provider = (dropdowns as any)?.[key];
    if (!provider) return [];

    const data = provider.data ?? normalizeDropdown(provider);
    return Array.isArray(data)
      ? (data as Array<{ id: number | string }>)
      : [];
  } catch {
    return [];
  }
};

const STATIC_DROPDOWN_KEYS = new Set([
  'Caste',
  'State',
  'Course',
  'Shift',
  'Channel',
  'LeadStatus',
  'Users',
  'Expertise',
  'DocumentSubmitted',
  'AdmissionCategory',
  'AdmissionType',
  'UniqueSource',
  'DiplomaStream',
  'EntranceExam',
]);

const isValidSelection = (
  dropdowns: DropdownResponse,
  key: string,
  value: number | string | null | undefined,
): boolean => {
  const numericValue = Number(value ?? 0);
  if (!numericValue || !Number.isFinite(numericValue)) return false;

  if (!STATIC_DROPDOWN_KEYS.has(key)) {
    // District, Taluka, City, Program, Source and Sub Status are loaded
    // dynamically inside StudentDetailsTab. A positive numeric ID means the
    // value was selected from one of those loaded lists.
    return numericValue > 0;
  }

  const options = getDropdownOptions(dropdowns, key);
  if (options.length === 0) return false;

  return options.some((option) => Number(option.id) === numericValue);
};

const isValidOptionalSelection = (
  dropdowns: DropdownResponse,
  key: string,
  value: number | string | null | undefined,
): boolean => {
  const numericValue = Number(value ?? 0);
  if (!numericValue) return true;
  return isValidSelection(dropdowns, key, numericValue);
};

const isStudentStepValid = (
  form: LeadFormState,
  dropdowns: DropdownResponse,
): boolean => {
  const name = (form.studentName || '').trim();
  if (!name || !NAME_REGEX.test(name)) return false;

  const mobile = (form.studentMobile || '').trim();
  if (!MOBILE_REGEX.test(mobile)) return false;

  const email = (form.email || '').trim();
  if (!email || !EMAIL_REGEX.test(email)) return false;

  const parent = (form.parentMobile || '').trim();
  if (parent && !MOBILE_REGEX.test(parent)) return false;

  if (!isValidSelection(dropdowns, 'Gender', form.gender)) return false;
  if (!isValidSelection(dropdowns, 'Caste', form.casteId)) return false;
  if (!isValidSelection(dropdowns, 'State', form.stateId)) return false;
  if (!isValidSelection(dropdowns, 'District', form.districtId)) return false;
  if (!isValidSelection(dropdowns, 'Taluka', form.talukaId)) return false;
  if (!isValidSelection(dropdowns, 'City', form.cityId)) return false;

  const preference = form.preferences?.[0];
  const courseId = preference?.courseId ?? 0;
  const programIds = preference?.programIds ?? [];
  const shiftId = preference?.shiftId ?? 0;

  if (!isValidSelection(dropdowns, 'Course', courseId)) return false;
  if (
    !Array.isArray(programIds) ||
    programIds.length === 0 ||
    programIds.some((id) => !isValidSelection(dropdowns, 'Program', id))
  ) {
    return false;
  }
  if (!isValidSelection(dropdowns, 'Shift', shiftId)) return false;

  const journey = form.leadJourney;
  if (!isValidSelection(dropdowns, 'Channel', journey.channelId)) return false;

  if (
    !Array.isArray(journey.sourceIds) ||
    journey.sourceIds.length === 0 ||
    journey.sourceIds.some((id) => !isValidSelection(dropdowns, 'Source', id))
  ) {
    return false;
  }

  if (!isValidSelection(dropdowns, 'Status', journey.leadStatusMasterId)) return false;
  if (!isValidSelection(dropdowns, 'SubStatus', journey.subStatusId)) return false;
  if (!isValidSelection(dropdowns, 'LeadOwner', journey.leadOwnerId)) return false;
  if (!isValidSelection(dropdowns, 'EnquiredFor', journey.enquiredForId)) return false;

  return true;
};

const isValidPercent = (v: number | null | undefined): boolean => {
  if (v === null || v === undefined || v === 0) return true;
  return Number.isFinite(v) && v >= 0 && v <= 100;
};

const isValidScore = (v: number | null | undefined): boolean => {
  if (v === null || v === undefined || v === 0) return true;
  return Number.isFinite(v) && v >= 0;
};

const isAcademicStepValid = (
  form: LeadFormState,
  dropdowns: DropdownResponse,
): boolean => {
  const a = form.academic;

  if (!isValidPercent(a.tenthPercentage)) return false;
  if (!isValidPercent(a.twelthPercentage)) return false;
  if (!isValidPercent(a.diplomaPercentage)) return false;
  if (!isValidPercent(a.graduationPercentage)) return false;
  if (!isValidPercent(a.entranceExamPercentile)) return false;

  if (!isValidScore(a.hscPcmTotal)) return false;
  if (!isValidScore(a.hscPmsTotal)) return false;
  if (!isValidScore(a.jeeScore)) return false;
  if (!isValidScore(a.cetPcmScore)) return false;

  if (!isValidOptionalSelection(dropdowns, 'DiplomaStream', a.diplomaStreamId)) return false;
  if (!isValidOptionalSelection(dropdowns, 'EntranceExam', a.entranceExamId)) return false;

  if (a.entranceExamId && !a.entranceExamPercentile) return false;

  return true;
};

const isDocumentsStepValid = (
  form: LeadFormState,
  dropdowns: DropdownResponse,
): boolean => {
  if (!Array.isArray(form.submittedDocumentTypeIds) || form.submittedDocumentTypeIds.length === 0) {
    return false;
  }

  if (
    form.submittedDocumentTypeIds.some(
      (id) => !isValidSelection(dropdowns, 'DocumentSubmitted', id),
    )
  ) {
    return false;
  }

  const preference = form.preferences?.[0];

  if (!isValidSelection(dropdowns, 'AdmissionCategory', preference?.admissionCategoryId)) {
    return false;
  }

  if (!isValidSelection(dropdowns, 'AdmissionType', preference?.admissionTypeId)) {
    return false;
  }

  if (!isValidSelection(dropdowns, 'UniqueSource', form.leadJourney.uniqueSourceId)) {
    return false;
  }

  return true;
};

export default function AddLeadScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();

  const [activeTab, setActiveTab] = useState('student');

  const [form, setForm] = useState<LeadFormState>(() => ({
    ...initialForm,
    studentName: route.params?.name ?? '',
    studentMobile: route.params?.phone ?? '',
    email: route.params?.email ?? '',
  }));

  const [dropdowns, setDropdowns] = useState<DropdownResponse>({});
  const [loadingDropdowns, setLoadingDropdowns] = useState(true);
  const [saving, setSaving] = useState(false);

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

  const currentStepValid = (() => {
    if (activeTab === 'student') return isStudentStepValid(form, dropdowns);
    if (activeTab === 'academic') return isAcademicStepValid(form, dropdowns);
    if (activeTab === 'documents') return isDocumentsStepValid(form, dropdowns);
    return false;
  })();

  const studentStepValid = isStudentStepValid(form, dropdowns);
  const academicStepValid = isAcademicStepValid(form, dropdowns);
  const documentsStepValid = isDocumentsStepValid(form, dropdowns);

  const isLastStep = activeTab === 'documents';

  const canPress = currentStepValid;

  /* ---- locked tabs (step-by-step gating) ---- */

  const lockedTabs = [
    ...(!studentStepValid ? ['academic', 'documents'] : []),
    ...(studentStepValid && !academicStepValid ? ['documents'] : []),
  ];

  const handleContinue = () => {
    if (!currentStepValid) {
      if (activeTab === 'student') {
        showToast('Please complete all Student Details before continuing.');
      } else if (activeTab === 'academic') {
        showToast('Please complete all Academic Details before continuing.');
      } else {
        showToast('Please complete all Document Details before continuing.');
      }
      return;
    }

    const idx = TAB_ORDER.indexOf(activeTab);
    if (idx < TAB_ORDER.length - 1) {
      setActiveTab(TAB_ORDER[idx + 1]);
    }
  };

  const handleCreateLead = async () => {
    if (!studentStepValid) {
      showToast('Please complete all Student Details.');
      setActiveTab('student');
      return;
    }

    if (!academicStepValid) {
      showToast('Please complete all Academic Details.');
      setActiveTab('academic');
      return;
    }

    if (!documentsStepValid) {
      showToast('Please complete all Document Details.');
      setActiveTab('documents');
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
        email: form.email.trim(),

        stateId: form.stateId,
        cityId: form.cityId,
        districtId: form.districtId,
        talukaId: form.talukaId,
        casteId: form.casteId,
        gender: form.gender,
        remarks: form.remarks.trim(),

        academic: cleanAcademic as any,
        preferences: cleanPreferences as any,

        leadJourney: {
          ...form.leadJourney,
          channelId: form.leadJourney.channelId || null,
          sourceIds: form.leadJourney.sourceIds ?? [],
          subStatusId: form.leadJourney.subStatusId || 0,
          uniqueSourceId: form.leadJourney.uniqueSourceId || null,
          enquiredForId: form.leadJourney.enquiredForId || null,
          nextActionAt: null,
        },

        leadDocuments: form.leadDocuments,
        submittedDocumentTypeIds: form.submittedDocumentTypeIds,
      };

      console.log('CREATE LEAD PAYLOAD:', JSON.stringify(payload, null, 2));

      await createLead(payload);

      showToast('Lead created successfully.');
      setTimeout(() => navigation.goBack(), 2500);
    } catch (error: any) {
      console.error('Create lead error:', error?.response?.data || error);
      const message =
        error?.response?.data?.message ||
        error?.response?.data?.error ||
        'Unable to create lead.';
      showToast(message);
    } finally {
      setSaving(false);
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
      <EditLeadHeader
        title="Add Lead"
        onSavePress={handleCreateLead}
      />

      <View style={styles.tabWrapper}>
        <EditLeadTabs
          activeTab={activeTab}
          onChange={setActiveTab}
          lockedTabs={lockedTabs}
        />
      </View>

      {loadingDropdowns ? (
        <View style={styles.loader}>
          <View style={styles.loaderCard}>
            <View style={styles.loaderIcon}>
              <ActivityIndicator size="small" color="#596AF0" />
            </View>

            <Text style={styles.loadingTitle}>
              Loading lead data
            </Text>

            <Text style={styles.loadingText}>
              Preparing the lead form...
            </Text>
          </View>
        </View>
      ) : (
        <ScrollView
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
            />
          )}

          {activeTab === 'academic' && (
            <AcademicDetailsTab
              form={form}
              dropdowns={dropdowns}
              updateAcademic={updateAcademic}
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
          { paddingBottom: Math.max(insets.bottom, 12) },
        ]}
      >
        <TouchableOpacity
          style={[
            styles.saveButton,
            (!canPress || saving) && styles.disabledButton,
          ]}
          onPress={handlePrimaryAction}
          disabled={!canPress || saving || loadingDropdowns}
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
  container: {
    flex: 1,
    backgroundColor: '#F7F9FA',
  },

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

  disabledButton: {
    opacity: 0.5,
  },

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

  saveTextContainer: {
    alignItems: 'flex-start',
  },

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