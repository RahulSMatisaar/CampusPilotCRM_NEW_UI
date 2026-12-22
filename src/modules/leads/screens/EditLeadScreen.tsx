import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { showToast } from '../../../components/Toast';
import EditLeadHeader from '../components/EditLeadHeader';
import EditLeadTabs from '../components/EditLeadTabs';
import StudentDetailsTab from '../components/StudentDetailsTab';
import AcademicDetailsTab from '../components/AcademicDetailsTab';
import DocumentDetailsTab from '../components/DocumentDetailsTab';
import OptionFormTab from '../components/OptionFormTab';
import { LeadFormSkeleton } from '../../../components/skeleton';
import { getLeadById, getLeadDropdowns, updateLead, isCurrentUserAdmin, DropdownResponse } from '../../../api/leadApi';
import { LeadFormState } from '../types/leadForm';
import {
  LEAD_FORM_TAB_ORDER,
  buildAcademicPayloadForSubmit,
  createEmptyAcademic,
  getAcademicStepIssue,
  getDocumentsStepError,
  getStudentStepError,
  mapApiLeadToForm,
  prepareOptionFormDocuments,
  resolveStatusAndSubStatusForSubmit,
} from '../utils/leadFormHelpers';
import { buildFieldLocks, FieldLocks } from '../utils/leadEditPermissions';
import { store } from '../../../store';
import { trackAnalyticsEvent } from '../../../analytics/mixpanelAnalytics';
import { validateEmail } from '../../../utils/emailValidation';
import { useIosKeyboardInputScroll } from '../../../utils/useIosKeyboardInputScroll';
import { formatLeadApiError, getLeadEmailError, getParentMobileError, getStudentMobileError, getStudentNameError } from '../utils/leadValidation';

const createPreferenceId = (): string => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
  const r = (Math.random() * 16) | 0;
  const v = c === 'x' ? r : (r & 0x3) | 0x8;
  return v.toString(16);
});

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
  programName: '',
  campaignId: 0,
  campaignName: '',
  campaignLocked: false,
  academic: createEmptyAcademic(),
  preferences: [
    {
      preferenceId: null,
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

export default function EditLeadScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();
  const leadId = route.params?.leadId;

  const [activeTab, setActiveTab] = useState('student');
  const loggedInUserId = Number(store.getState().auth.user?.loginId) || 0;
  const scrollViewRef = useRef<ScrollView | null>(null);
  const { ensureInputVisible, handleIosScroll } = useIosKeyboardInputScroll(
    scrollViewRef,
    insets.top + 116,
    86,
  );

  const preferredCourseOffset = useRef<number | null>(null);
  const studentFieldOffsets = useRef<Record<string, number>>({});
  const academicFieldOffsets = useRef<Record<string, number>>({});
  const pendingErrorScrollRef = useRef<{ tab: string; field: string } | null>(null);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);

  const [form, setForm] = useState<LeadFormState>(emptyForm);
  const [dropdowns, setDropdowns] = useState<DropdownResponse>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showValidationErrors, setShowValidationErrors] = useState(false);
  const [locks, setLocks] = useState<FieldLocks>({});
  const hasLockedFields = Object.values(locks).some(Boolean);

  useEffect(() => {
    if (leadId) loadScreen();
  }, [leadId]);

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const showSub = Keyboard.addListener('keyboardWillShow', () => setIsKeyboardVisible(true));
    const hideSub = Keyboard.addListener('keyboardWillHide', () => setIsKeyboardVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const pending = pendingErrorScrollRef.current;
    if (!pending || pending.tab !== activeTab) return;
    pendingErrorScrollRef.current = null;
    const timer = setTimeout(() => {
      if (pending.tab === 'student') {
        if (pending.field === 'preferredCourse') scrollToPreferredCourse();
        else scrollToStudentField(pending.field);
      } else if (pending.tab === 'academic') {
        scrollToAcademicField(pending.field);
      }
    }, 80);
    return () => clearTimeout(timer);
  }, [activeTab]);

  const loadScreen = async () => {
    try {
      setLoading(true);
      const [leadResponse, dropdownResponse] = await Promise.all([
        getLeadById(String(leadId), { forceRefresh: true }),
        getLeadDropdowns({ forceRefresh: true }),
      ]);
      setDropdowns(dropdownResponse);
      const apiLead = leadResponse.data?.data ?? leadResponse.data;
      const mappedForm = mapApiLeadToForm(apiLead, loggedInUserId);
      setForm(mappedForm);
      setLocks(buildFieldLocks(mappedForm, isCurrentUserAdmin()));
    } catch (error: any) {
      console.error('Load edit lead error:', error?.response?.data || error);
      showToast('Unable to load lead details.');
      setTimeout(() => navigation.goBack(), 2000);
    } finally {
      setLoading(false);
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

  const studentStepError = getStudentStepError(form, locks);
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
    if (Platform.OS === 'ios') Keyboard.dismiss();
    setShowValidationErrors(true);
    const switchingTab = activeTab !== 'student';
    setActiveTab('student');
    const message = getStudentStepError(form, locks);
    if (message) showToast(message);

    let targetField: string | null = null;
    if (message?.startsWith('Program')) targetField = 'preferredCourse';
    else if (message?.startsWith('Student Name')) targetField = 'studentName';
    else if (message?.startsWith('Student Mobile')) targetField = 'studentMobile';
    else if (message?.toLowerCase().includes('parent')) targetField = 'parentMobile';
    else if (getLeadEmailError(form.email.trim())) targetField = 'email';

    if (!targetField) return;
    if (Platform.OS === 'ios' && switchingTab) {
      pendingErrorScrollRef.current = { tab: 'student', field: targetField };
      return;
    }
    if (targetField === 'preferredCourse') scrollToPreferredCourse();
    else scrollToStudentField(targetField);
  };

  const handleContinue = () => {
    if (!currentStepValid) {
      if (Platform.OS === 'ios') Keyboard.dismiss();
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
    if (Platform.OS === 'ios') Keyboard.dismiss();
    const idx = LEAD_FORM_TAB_ORDER.indexOf(activeTab as any);
    if (idx < LEAD_FORM_TAB_ORDER.length - 1) setActiveTab(LEAD_FORM_TAB_ORDER[idx + 1]);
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
      if (Platform.OS === 'ios') Keyboard.dismiss();
      const switchingTab = activeTab !== 'academic';
      setActiveTab('academic');
      const issue = getAcademicStepIssue(form, dropdowns);
      if (issue) {
        showToast(issue.message);
        if (Platform.OS === 'ios' && switchingTab) {
          pendingErrorScrollRef.current = { tab: 'academic', field: issue.field };
        } else {
          scrollToAcademicField(issue.field);
        }
      }
      return;
    }
    if (!documentsStepValid) {
      if (Platform.OS === 'ios') Keyboard.dismiss();
      setActiveTab('documents');
      const docErr = getDocumentsStepError(form);
      if (docErr) showToast(docErr);
      return;
    }

    try {
      setSaving(true);

      let uploadedDocs: any[] = [];
      try {
        uploadedDocs = await prepareOptionFormDocuments(form, leadId);
      } catch (uploadErr: any) {
        showToast(`Option Form upload failed: ${formatLeadApiError(uploadErr, 'File upload failed')}`);
        setSaving(false);
        return;
      }

      const { statusId, subStatusId } = await resolveStatusAndSubStatusForSubmit(
        form,
        dropdowns,
        true,
      );
      const cleanAcademic = buildAcademicPayloadForSubmit(form, dropdowns);

      const cleanPreferences = form.preferences.map((p) => {
        const categoryIds = Array.isArray(p.admissionCategoryIds) && p.admissionCategoryIds.length > 0
          ? p.admissionCategoryIds
          : p.admissionCategoryId
            ? [p.admissionCategoryId]
            : [];
        return {
          preferenceId: p.preferenceId || null,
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
        id: Number(leadId) || leadId,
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
          remarks: cleanRemarks,
          casteId: form.casteId || null,
        },
        academic: cleanAcademic,
        preferences: cleanPreferences,
        leadJourney: {
          ...form.leadJourney,
          channelId: form.leadJourney.channelId || null,
          enquiredForId: form.leadJourney.enquiredForId || null,
          uniqueSourceId: form.leadJourney.uniqueSourceId || null,
          leadOwnerId: form.leadJourney.leadOwnerId || loggedInUserId,
          leadStatusMasterId: statusId,
          subStatusId: subStatusId,
          notes: cleanRemarks,
          campaignId: form.campaignLocked ? null : (form.campaignId || null),
          nextActionAt: null,
        },
        leadDocuments: uploadedDocs,
        submittedDocumentTypeIds: form.submittedDocumentTypeIds,
      };

      await updateLead(String(leadId), payload);
      void trackAnalyticsEvent('Lead Updated');
      showToast('Lead updated successfully.');
      setTimeout(() => navigation.goBack(), 2000);
    } catch (error: any) {
      console.error('Update lead error:', error?.response?.data || error);
      showToast(formatLeadApiError(error, 'Unable to update lead.'));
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
      if (Platform.OS === 'ios') Keyboard.dismiss();
      const switchingTab = activeTab !== 'academic';
      setShowValidationErrors(true);
      setActiveTab('academic');
      const issue = getAcademicStepIssue(form, dropdowns);
      if (issue) {
        showToast(issue.message);
        if (Platform.OS === 'ios' && switchingTab) {
          pendingErrorScrollRef.current = { tab: 'academic', field: issue.field };
        } else {
          scrollToAcademicField(issue.field);
        }
      }
      return;
    }
    if (Platform.OS === 'ios') Keyboard.dismiss();
    setShowValidationErrors(true);
    setActiveTab('documents');
    const docErr = getDocumentsStepError(form);
    if (docErr) showToast(docErr);
  };

  const handleTabChange = (nextTab: string) => {
    if (Platform.OS === 'ios') Keyboard.dismiss();
    setActiveTab(nextTab);
  };

  const handlePrimaryAction = () => {
    if (isLastStep) handleUpdate();
    else handleContinue();
  };

  if (loading) return <LeadFormSkeleton type="edit" />;

  return (
    <View style={styles.container}>
      <EditLeadHeader title="Edit Lead" showSaveIcon={false} />
      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        enabled={Platform.OS === 'ios'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top : undefined}
      >
        <View style={styles.tabsWrapper}>
          <EditLeadTabs
            activeTab={activeTab}
            onChange={handleTabChange}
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
          keyboardDismissMode={Platform.OS === 'ios' ? 'on-drag' : undefined}
          contentInsetAdjustmentBehavior={Platform.OS === 'ios' ? 'never' : undefined}
          onScroll={handleIosScroll}
          scrollEventThrottle={Platform.OS === 'ios' ? 16 : undefined}
        >
          {activeTab === 'student' && (
            <StudentDetailsTab
              form={form}
              locks={locks}
              dropdowns={dropdowns}
              updateForm={updateForm}
              updateJourney={updateJourney}
              updatePreference={updatePreference}
              updateAcademic={updateAcademic}
              allowAdmittedStatus
              showValidationErrors={showValidationErrors}
              onPreferredCourseLayout={(y) => {
                preferredCourseOffset.current = y;
              }}
              onStudentFieldLayout={(field, y) => {
                studentFieldOffsets.current[field] = y;
              }}
              onInputFocus={ensureInputVisible}
            />
          )}
          {activeTab === 'academic' && (
            <AcademicDetailsTab
              form={form}
              locks={locks}
              dropdowns={dropdowns}
              updateAcademic={updateAcademic}
              showValidationErrors={showValidationErrors}
              onAcademicFieldLayout={(field, y) => {
                academicFieldOffsets.current[field] = y;
              }}
              onInputFocus={ensureInputVisible}
            />
          )}
          {activeTab === 'documents' && (
            <DocumentDetailsTab
              form={form}
              dropdowns={dropdowns}
              updateDocuments={updateDocuments}
              updateForm={updateForm}
              showValidationErrors={showValidationErrors}
              onInputFocus={ensureInputVisible}
            />
          )}
          {activeTab === 'option' && (
            <OptionFormTab
              optionFile={form.optionFile}
              setOptionFile={(file) => updateForm({ optionFile: file })}
            />
          )}
        </ScrollView>

        <View
          style={[
            styles.footer,
            {
              paddingBottom:
                Platform.OS === 'ios' && isKeyboardVisible
                  ? 12
                  : Math.max(insets.bottom, 16) + 12,
            },
          ]}
        >
          <TouchableOpacity
            style={[styles.saveButton, (!canPress || saving) && styles.disabledButton]}
            onPress={handlePrimaryAction}
            disabled={saving}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={isLastStep ? 'Update Lead' : 'Continue'}
          >
            {saving ? (
              <>
                <ActivityIndicator color="#FFFFFF" size="small" />
                <Text
                  style={styles.savingText}
                  maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                >
                  Updating...
                </Text>
              </>
            ) : (
              <>
                <MaterialIcons
                  name={isLastStep ? 'check-circle-outline' : 'arrow-forward'}
                  size={20}
                  color="#FFFFFF"
                />
                <Text
                  style={styles.saveButtonText}
                  maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                >
                  {isLastStep ? 'Update Lead' : 'Continue'}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F7F6' },
  keyboardContainer: { flex: 1 },
  scrollView: { flex: 1 },
  scrollContent: { paddingTop: 8, paddingBottom: 24 },
  tabsWrapper: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingTop: 6,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#E8ECEA',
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
