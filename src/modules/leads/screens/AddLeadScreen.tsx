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

/* =========================================================
   VALIDATION — MATCHES WEB (only these are required)
   Student:  name, mobile, email, preferred course
   Academic: percentages 0–100, scores 0–999
   Documents: nothing required
========================================================= */

const isStudentStepValid = (form: LeadFormState): boolean => {
  const name = (form.studentName || '').trim();
  if (!name) return false;
  if (name.length < 2) return false;
  if (/^\d/.test(name)) return false;
  if (/\d/.test(name)) return false;
  if (!NAME_REGEX.test(name)) return false;

  const mobile = (form.studentMobile || '').trim();
  if (!MOBILE_REGEX.test(mobile)) return false;

  const email = (form.email || '').trim();
  if (!EMAIL_REGEX.test(email)) return false;

  const parent = (form.parentMobile || '').trim();
  if (parent && !MOBILE_REGEX.test(parent)) return false;

  const courseId = form.preferences?.[0]?.courseId ?? 0;
  if (!courseId) return false;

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

const isAcademicStepValid = (form: LeadFormState): boolean => {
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

  return true;
};

/* Documents step has nothing mandatory — matches web */
const isDocumentsStepValid = (_form: LeadFormState): boolean => true;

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
  const canPress = currentStepValid;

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
          leadStatusMasterId: form.leadJourney.leadStatusMasterId || 0,
          subStatusId: form.leadJourney.subStatusId || 0,
          leadOwnerId: form.leadJourney.leadOwnerId || 0,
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
        sentStatusId: form.leadJourney?.leadStatusMasterId,
        sentSubStatusId: form.leadJourney?.subStatusId,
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
