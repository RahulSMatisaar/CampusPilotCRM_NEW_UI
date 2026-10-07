import React, { useEffect, useState } from 'react';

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
  normalizeDropdown,
} from '../../../api/leadApi';

import { LeadFormState } from '../types/leadForm';

const TAB_ORDER = ['student', 'academic', 'documents'];

const createPreferenceId = () => {
  return `${Date.now()}-${Math.random()
    .toString(16)
    .slice(2)}`;
};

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

export default function EditLeadScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();

  const leadId = route.params?.leadId;

  const [activeTab, setActiveTab] = useState('student');
  const [form, setForm] = useState<LeadFormState>(emptyForm);
  const [dropdowns, setDropdowns] = useState<DropdownResponse>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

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

      console.log(
        'EDIT LEAD RESPONSE:',
        JSON.stringify(apiLead, null, 2),
      );

      setForm(mapApiLeadToForm(apiLead));
    } catch (error: any) {
      console.error(
        'Load edit lead error:',
        error?.response?.data || error,
      );

      showToast('Unable to load lead details.');
      setTimeout(() => navigation.goBack(), 2500);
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

  const handleUpdate = async () => {
    if (!leadId) {
      showToast('Lead ID is missing.');
      return;
    }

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

      const payload: UpdateLeadPayload = {
        leadBasic: {
          studentName: form.studentName.trim(),
          studentMobile: form.studentMobile.trim(),
          parentMobile: form.parentMobile.trim(),
          email: form.email.trim(),
          stateId: form.stateId || (null as any),
          cityId: form.cityId || (null as any),
          districtId: form.districtId || (null as any),
          talukaId: form.talukaId || (null as any),
          gender: form.gender || (null as any),
          remarks: form.remarks.trim(),
          casteId: form.casteId || (null as any),
        },

        academic: {
          ...form.academic,
          diplomaStreamId: form.academic.diplomaStreamId || null,
          entranceExamId: form.academic.entranceExamId || null,
          entranceExamPercentile:
            form.academic.entranceExamPercentile || null,
        } as any,

        preferences: form.preferences.map((p) => ({
          ...p,
          shiftId: p.shiftId || null,
          admissionTypeId: p.admissionTypeId || null,
          admissionCategoryId: p.admissionCategoryId || null,
          escalationCallId: p.escalationCallId || null,
        })) as any,

        leadJourney: {
          ...form.leadJourney,
          channelId: form.leadJourney.channelId || null,
          enquiredForId: form.leadJourney.enquiredForId || null,
          uniqueSourceId: form.leadJourney.uniqueSourceId || null,
          subStatusId: form.leadJourney.subStatusId || 0,
          nextActionAt: null,
        } as any,

        leadDocuments: form.leadDocuments,
        submittedDocumentTypeIds: form.submittedDocumentTypeIds,
      };

      console.log(
        'UPDATE LEAD PAYLOAD:',
        JSON.stringify(payload, null, 2),
      );

      await updateLead(String(leadId), payload);

      showToast('Lead updated successfully.');
      setTimeout(() => navigation.goBack(), 2500);
    } catch (error: any) {
      console.error(
        'Update lead error:',
        error?.response?.data || error,
      );

      const message =
        error?.response?.data?.message ||
        error?.response?.data?.error ||
        'Unable to update lead.';

      showToast(message);
    } finally {
      setSaving(false);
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
            <MaterialIcons
              name="edit-note"
              size={27}
              color="#596AF0"
            />
          </View>

          <ActivityIndicator size="small" color="#596AF0" />

          <Text style={styles.loadingTitle}>
            Loading lead
          </Text>

          <Text style={styles.loadingText}>
            Preparing lead details...
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <EditLeadHeader
        title="Edit Lead"
        onSavePress={handleUpdate}
      />

      <View style={styles.tabsWrapper}>
        <EditLeadTabs
          activeTab={activeTab}
          onChange={setActiveTab}
          lockedTabs={lockedTabs}
        />
      </View>

      <ScrollView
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
          disabled={!canPress || saving}
          activeOpacity={0.85}
        >
          {saving ? (
            <>
              <ActivityIndicator color="#FFFFFF" size="small" />
              <Text style={styles.savingText}>
                Saving...
              </Text>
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
      leadOwnerId: Number(journey?.leadOwnerId ?? 0),
      sendEmail: Boolean(journey?.sendEmail),
      sendSms: Boolean(journey?.sendSms),
      enquiredForId: Number(journey?.enquiredForId ?? 0),
      notes: journey?.notes ?? '',
      uniqueSourceId: Number(journey?.uniqueSourceId ?? 0),
      nextActionAt: journey?.nextActionAt ?? new Date().toISOString(),
    },

    leadDocuments: Array.isArray(lead?.leadDocuments)
      ? lead.leadDocuments
      : [],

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

  disabledButton: {
    opacity: 0.5,
  },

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