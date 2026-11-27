import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, Text, ActivityIndicator } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { showToast } from '../../../components/Toast';
import EditLeadHeader from '../components/EditLeadHeader';
import EditLeadTabs from '../components/EditLeadTabs';
import StudentDetailsTab from '../components/StudentDetailsTab';
import AcademicDetailsTab from '../components/AcademicDetailsTab';
import DocumentDetailsTab from '../components/DocumentDetailsTab';
import OptionFormTab from '../components/OptionFormTab';
import { LeadFormCardSkeleton } from '../../../components/skeleton';
import { createLead, getLeadDropdowns, DropdownResponse } from '../../../api/leadApi';
import { LeadFormState } from '../types/leadForm';
import { store } from '../../../store';
<<<<<<< HEAD
import { formatLeadApiError, getLeadEmailError, normalizeStudentMobileInput } from '../utils/leadValidation';
import {
  buildAcademicPayloadForSubmit,
  createEmptyAcademic,
  getAcademicStepIssue,
  getDocumentsStepError,
  getStudentStepError,
  LEAD_FORM_TAB_ORDER,
  prepareOptionFormDocuments,
  resolveStatusAndSubStatusForSubmit,
} from '../utils/leadFormHelpers';
=======
import { validateEmail } from '../../../utils/emailValidation';
import { getParentMobileError, getStudentMobileError, getStudentNameError, normalizeStudentMobileInput } from '../utils/leadValidation';
import { trackAnalyticsEvent } from '../../../analytics/mixpanelAnalytics';

const TAB_ORDER = ['student', 'academic', 'documents'];
>>>>>>> 2ffc5fa93e755399b9b738395f359dfdcb25c975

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
  programName: '',
  campaignId: 0,
  campaignName: '',
  campaignLocked: false,
  academic: createEmptyAcademic(),
  preferences: [
    {
      preferenceId: '',
      courseId: 0,
      programIds: [],
      shiftId: 0,
      admissionTypeId: 0,
      admissionCategoryId: 0,
      admissionCategoryIds: [],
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
    campaignId: null,
    nextActionAt: null,
  },
  leadDocuments: [],
  submittedDocumentTypeIds: [],
  optionFile: null,
  initialOptionDocId: null,
};

export default function AddLeadScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState('student');
  const loggedInUserId = Number(store.getState().auth.user?.loginId) || 0;

  const scrollViewRef = useRef<ScrollView | null>(null);
  const preferredCourseOffset = useRef<number | null>(null);
  const studentFieldOffsets = useRef<Record<string, number>>({});
  const academicFieldOffsets = useRef<Record<string, number>>({});

  const [form, setForm] = useState<LeadFormState>(() => {
    const routeProgramId = route.params?.programId ? Number(route.params.programId) : 0;
    const routeCourseId = route.params?.courseId ? Number(route.params.courseId) : 0;
    return {
      ...initialForm,
      leadJourney: { ...initialForm.leadJourney, leadOwnerId: loggedInUserId },
      studentName: route.params?.name ?? '',
      studentMobile: route.params?.phone ? normalizeStudentMobileInput(route.params.phone) : '',
      email: route.params?.email ?? '',
      preferences: initialForm.preferences.map((p, idx) => {
        if (idx !== 0) return p;
        const updated = { ...p };
        if (routeProgramId > 0) updated.programIds = [routeProgramId];
        if (routeCourseId > 0) updated.courseId = routeCourseId;
        return updated;
      }),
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
      const response = await getLeadDropdowns({ forceRefresh: true });
      setDropdowns(response);
    } catch (error: any) {
      console.error('GetMultiple dropdown error:', error);
      showToast('Unable to load lead dropdown data.');
    } finally {
      setLoadingDropdowns(false);
    }
  };

  const updateForm = (patch: Partial<LeadFormState>) =>
    setForm((previous) => ({ ...previous, ...patch }));
  const updateAcademic = (patch: Partial<LeadFormState['academic']>) =>
    setForm((previous) => ({ ...previous, academic: { ...previous.academic, ...patch } }));
  const updateJourney = (patch: Partial<LeadFormState['leadJourney']>) =>
    setForm((previous) => ({ ...previous, leadJourney: { ...previous.leadJourney, ...patch } }));
  const updatePreference = (patch: Partial<LeadFormState['preferences'][0]>) =>
    setForm((previous) => ({ ...previous, preferences: [{ ...previous.preferences[0], ...patch }] }));
  const updateDocuments = (ids: number[]) =>
    setForm((previous) => ({ ...previous, submittedDocumentTypeIds: ids }));

  const studentStepError = getStudentStepError(form);
  const studentStepValid = studentStepError === null;
  const academicIssue = getAcademicStepIssue(form, dropdowns);
  const academicStepValid = academicIssue === null;
  const documentsStepError = getDocumentsStepError(form);
  const documentsStepValid = documentsStepError === null;

  const currentStepValid = (() => {
    if (activeTab === 'student') return studentStepValid;
    if (activeTab === 'academic') return academicStepValid;
    if (activeTab === 'documents') return documentsStepValid;
    if (activeTab === 'option') return true;
    return false;
  })();

  const isLastStep = activeTab === 'option';
  const canPress = studentStepValid && academicStepValid && documentsStepValid;
  const lockedTabs = [
    ...(!studentStepValid ? ['academic', 'documents', 'option'] : []),
    ...(studentStepValid && !academicStepValid ? ['documents', 'option'] : []),
    ...(studentStepValid && academicStepValid && !documentsStepValid ? ['option'] : []),
  ];

  const scrollToPreferredCourse = () => {
    const offset = preferredCourseOffset.current;
    if (offset === null) return;
    requestAnimationFrame(() => scrollViewRef.current?.scrollTo({ y: Math.max(0, offset - 12), animated: true }));
  };
  const scrollToStudentField = (field: string) => {
    const offset = studentFieldOffsets.current[field];
    if (offset === undefined) return;
    requestAnimationFrame(() => scrollViewRef.current?.scrollTo({ y: Math.max(0, offset - 12), animated: true }));
  };
  const scrollToAcademicField = (field: string) => {
    const offset = academicFieldOffsets.current[field];
    if (offset === undefined) return;
    requestAnimationFrame(() => scrollViewRef.current?.scrollTo({ y: Math.max(0, offset - 12), animated: true }));
  };

  const handleInvalidStudentStep = () => {
    setShowValidationErrors(true);
    setActiveTab('student');
    const message = getStudentStepError(form);
    if (message) showToast(message);

    if (message?.startsWith('Program')) scrollToPreferredCourse();
    else if (message?.startsWith('Student Name')) scrollToStudentField('studentName');
    else if (message?.startsWith('Student Mobile')) scrollToStudentField('studentMobile');
    else if (message?.toLowerCase().includes('parent')) scrollToStudentField('parentMobile');
    else if (getLeadEmailError(form.email.trim())) scrollToStudentField('email');
  };

  const handleContinue = () => {
    if (!currentStepValid) {
      if (activeTab === 'student') handleInvalidStudentStep();
      else if (activeTab === 'academic') {
        setShowValidationErrors(true);
        const issue = getAcademicStepIssue(form, dropdowns);
        if (issue) {
          showToast(issue.message);
          scrollToAcademicField(issue.field);
        }
      } else if (activeTab === 'documents') {
        setShowValidationErrors(true);
        const docErr = getDocumentsStepError(form);
        if (docErr) showToast(docErr);
      }
      return;
    }
    const idx = LEAD_FORM_TAB_ORDER.indexOf(activeTab as any);
    if (idx < LEAD_FORM_TAB_ORDER.length - 1) setActiveTab(LEAD_FORM_TAB_ORDER[idx + 1]);
  };

  const handleCreateLead = async () => {
    setShowValidationErrors(true);
    if (!studentStepValid) {
      handleInvalidStudentStep();
      return;
    }
    if (!academicStepValid) {
      setActiveTab('academic');
      const issue = getAcademicStepIssue(form, dropdowns);
      if (issue) {
        showToast(issue.message);
        scrollToAcademicField(issue.field);
      }
      return;
    }
    if (!documentsStepValid) {
      setActiveTab('documents');
      const docErr = getDocumentsStepError(form);
      if (docErr) showToast(docErr);
      return;
    }

    try {
      setSaving(true);

      let uploadedDocs: any[] = [];
      try {
        uploadedDocs = await prepareOptionFormDocuments(form, null);
      } catch (uploadErr: any) {
        showToast(`Option Form upload failed: ${formatLeadApiError(uploadErr, 'File upload failed')}`);
        setSaving(false);
        return;
      }

      const { statusId, subStatusId } = await resolveStatusAndSubStatusForSubmit(
        form,
        dropdowns,
        false,
      );
      const cleanAcademic = buildAcademicPayloadForSubmit(form, dropdowns);

      const cleanPreferences = form.preferences.map((p) => {
        const categoryIds = Array.isArray(p.admissionCategoryIds) && p.admissionCategoryIds.length > 0
          ? p.admissionCategoryIds
          : p.admissionCategoryId
            ? [p.admissionCategoryId]
            : [];
        return {
          preferenceId: null,
          programIds: p.programIds,
          courseId: p.courseId || undefined,
          shiftId: p.shiftId || null,
          admissionTypeId: p.admissionTypeId || null,
          admissionCategoryId: categoryIds[0] || null,
          admissionCategoryIds: categoryIds,
          escalationCallId: p.escalationCallId || null,
        };
      });

      const cleanRemarks = form.remarks.trim();

      const payload: any = {
        studentName: form.studentName.trim(),
        studentMobile: form.studentMobile.trim(),
        parentMobile: form.parentMobile.trim(),
        email: form.email.trim(),
        stateId: form.stateId || null,
        cityId: form.cityId || null,
        districtId: form.districtId || null,
        talukaId: form.talukaId || null,
        casteId: form.casteId || null,
        gender: form.gender || null,
        remarks: cleanRemarks,
        academic: cleanAcademic,
        preferences: cleanPreferences,
        leadJourney: {
          ...form.leadJourney,
          channelId: form.leadJourney.channelId || null,
          sourceIds: form.leadJourney.sourceIds ?? [],
          leadStatusMasterId: statusId,
          subStatusId: subStatusId,
          leadOwnerId: form.leadJourney.leadOwnerId || loggedInUserId,
          notes: cleanRemarks,
          uniqueSourceId: form.leadJourney.uniqueSourceId || null,
          enquiredForId: form.leadJourney.enquiredForId || null,
          campaignId: form.campaignLocked ? null : (form.campaignId || null),
          nextActionAt: null,
        },
        leadDocuments: uploadedDocs,
        submittedDocumentTypeIds: form.submittedDocumentTypeIds,
      };

      await createLead(payload);
<<<<<<< HEAD
      showToast('Lead added successfully!');
      setTimeout(() => navigation.goBack(), 1500);
=======
      void trackAnalyticsEvent('Lead Created', { entry_point: 'full_form' });
      showToast('Lead created successfully.');
      setTimeout(() => navigation.goBack(), 2000);
>>>>>>> 2ffc5fa93e755399b9b738395f359dfdcb25c975
    } catch (error: any) {
      console.error('Create lead error:', error?.response?.data || error);
      showToast(formatLeadApiError(error, 'Unable to create lead.'));
    } finally {
      setSaving(false);
    }
  };

  const handleLockedTabPress = () => {
    if (!studentStepValid) {
      handleInvalidStudentStep();
      return;
    }
    if (!academicStepValid) {
      setShowValidationErrors(true);
      setActiveTab('academic');
      const issue = getAcademicStepIssue(form, dropdowns);
      if (issue) {
        showToast(issue.message);
        scrollToAcademicField(issue.field);
      }
      return;
    }
    setShowValidationErrors(true);
    setActiveTab('documents');
    const docErr = getDocumentsStepError(form);
    if (docErr) showToast(docErr);
  };

  const handlePrimaryAction = () => {
    if (isLastStep) handleCreateLead();
    else handleContinue();
  };

  return (
    <View style={styles.container}>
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
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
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
              updateAcademic={updateAcademic}
              allowAdmittedStatus={false}
              showValidationErrors={showValidationErrors}
              onPreferredCourseLayout={(y) => {
                preferredCourseOffset.current = y;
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
              showValidationErrors={showValidationErrors}
            />
          )}
          {activeTab === 'option' && (
            <OptionFormTab
              optionFile={form.optionFile}
              setOptionFile={(file) => updateForm({ optionFile: file })}
            />
          )}
        </ScrollView>
      )}

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) + 12 }]}>
        <TouchableOpacity
          style={[styles.saveButton, (!canPress || saving) && styles.disabledButton]}
          onPress={handlePrimaryAction}
          disabled={saving || loadingDropdowns}
          activeOpacity={0.85}
        >
          {saving ? (
            <>
              <ActivityIndicator color="#FFFFFF" />
              <Text style={styles.savingText}>Creating Lead...</Text>
            </>
          ) : (
            <>
              <View style={styles.plusCircle}>
                <Text style={styles.plusText}>{isLastStep ? '+' : '→'}</Text>
              </View>
              <View style={styles.saveTextContainer}>
                <Text style={styles.saveButtonText}>{isLastStep ? 'Create Lead' : 'Continue'}</Text>
                <Text style={styles.saveButtonSubtext}>{isLastStep ? 'Submit new enquiry' : 'Next step'}</Text>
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
  tabWrapper: { backgroundColor: '#FFFFFF', paddingHorizontal: 8, paddingTop: 4, paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: '#EEF1F2' },
  scrollContent: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 25 },
  footer: { backgroundColor: '#FFFFFF', paddingHorizontal: 16, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#E9ECEE' },
  saveButton: { minHeight: 58, backgroundColor: '#596AF0', borderRadius: 17, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, shadowColor: '#596AF0', shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  disabledButton: { opacity: 0.5 },
  plusCircle: { width: 36, height: 36, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  plusText: { color: '#FFFFFF', fontSize: 20, lineHeight: 24, fontWeight: '600' },
  saveTextContainer: { alignItems: 'flex-start' },
  saveButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  saveButtonSubtext: { marginTop: 2, color: 'rgba(255,255,255,0.72)', fontSize: 10 },
  savingText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700', marginLeft: 9 },
});
