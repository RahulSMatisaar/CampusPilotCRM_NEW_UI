import React, { useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Text,
  ActivityIndicator,
  Alert,
} from 'react-native';

import { useNavigation, useRoute } from '@react-navigation/native';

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

export default function AddLeadScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();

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
      Alert.alert('Error', 'Unable to load lead dropdown data.');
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

  const validate = () => {
    if (!form.studentName.trim()) {
      Alert.alert('Validation', 'Please enter student name.');
      setActiveTab('student');
      return false;
    }

    if (!form.studentMobile.trim()) {
      Alert.alert('Validation', 'Please enter student mobile.');
      setActiveTab('student');
      return false;
    }

    return true;
  };

  const handleCreateLead = async () => {
    if (!validate()) return;

    try {
      setSaving(true);

      // FLAT payload — matches backend CreateLeadRequest exactly.
      // Backend requires: null (not 0) for any ID field the user did not select.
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

      console.log(
        'CREATE LEAD PAYLOAD:',
        JSON.stringify(payload, null, 2),
      );

      await createLead(payload);

      Alert.alert('Success', 'Lead created successfully.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (error: any) {
      console.error(
        'Create lead error:',
        error?.response?.data || error,
      );

      const message =
        error?.response?.data?.message ||
        error?.response?.data?.error ||
        'Unable to create lead.';

      Alert.alert('Create Lead Failed', message);
    } finally {
      setSaving(false);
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
        />
      </View>

      {loadingDropdowns ? (
        <View style={styles.loader}>
          <View style={styles.loaderCard}>
            <View style={styles.loaderIcon}>
              <ActivityIndicator size="small" color="#FF8A3D" />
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
            />
          )}
        </ScrollView>
      )}

      <View style={styles.footer}>
        <TouchableOpacity
          style={[
            styles.saveButton,
            saving && styles.disabledButton,
          ]}
          onPress={handleCreateLead}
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
                <Text style={styles.plusText}>+</Text>
              </View>

              <View style={styles.saveTextContainer}>
                <Text style={styles.saveButtonText}>
                  Add Lead
                </Text>

                <Text style={styles.saveButtonSubtext}>
                  Create new lead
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
    backgroundColor: '#FFF1E7',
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
    paddingBottom: 12,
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
    shadowOffset: {
      width: 0,
      height: 4,
    },

    elevation: 3,
  },

  disabledButton: {
    opacity: 0.6,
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
    fontSize: 23,
    lineHeight: 25,
    fontWeight: '400',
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