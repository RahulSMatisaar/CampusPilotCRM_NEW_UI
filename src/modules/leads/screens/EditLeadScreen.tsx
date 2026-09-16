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

import {
  useNavigation,
  useRoute,
} from '@react-navigation/native';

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

export default function EditLeadScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();

  const leadId = route.params?.leadId;

  const [activeTab, setActiveTab] =
    useState('student');

  const [form, setForm] =
    useState<LeadFormState>(emptyForm);

  const [dropdowns, setDropdowns] =
    useState<DropdownResponse>({});

  const [loading, setLoading] =
    useState(true);

  const [saving, setSaving] =
    useState(false);

  useEffect(() => {
    if (leadId) {
      loadScreen();
    }
  }, [leadId]);

  const loadScreen = async () => {
    try {
      setLoading(true);

      const [
        leadResponse,
        dropdownResponse,
      ] = await Promise.all([
        getLeadById(String(leadId)),
        getLeadDropdowns(),
      ]);

      setDropdowns(dropdownResponse);

      const apiLead =
        leadResponse.data?.data ??
        leadResponse.data;

      console.log(
        'EDIT LEAD RESPONSE:',
        JSON.stringify(
          apiLead,
          null,
          2,
        ),
      );

      setForm(mapApiLeadToForm(apiLead));
    } catch (error: any) {
      console.error(
        'Load edit lead error:',
        error?.response?.data || error,
      );

      Alert.alert(
        'Error',
        'Unable to load lead details.',
        [
          {
            text: 'OK',
            onPress: () =>
              navigation.goBack(),
          },
        ],
      );
    } finally {
      setLoading(false);
    }
  };

  const updateForm = (
    patch: Partial<LeadFormState>,
  ) => {
    setForm((previous) => ({
      ...previous,
      ...patch,
    }));
  };

  const updateAcademic = (
    patch: Partial<LeadFormState['academic']>,
  ) => {
    setForm((previous) => ({
      ...previous,
      academic: {
        ...previous.academic,
        ...patch,
      },
    }));
  };

  const updateJourney = (
    patch: Partial<LeadFormState['leadJourney']>,
  ) => {
    setForm((previous) => ({
      ...previous,
      leadJourney: {
        ...previous.leadJourney,
        ...patch,
      },
    }));
  };

  const updatePreference = (
    patch: Partial<LeadFormState['preferences'][0]>,
  ) => {
    setForm((previous) => ({
      ...previous,
      preferences: [
        {
          ...previous.preferences[0],
          ...patch,
        },
      ],
    }));
  };

  const updateDocuments = (ids: number[]) => {
    setForm((previous) => ({
      ...previous,
      submittedDocumentTypeIds: ids,
    }));
  };

  const handleUpdate = async () => {
    if (!leadId) {
      Alert.alert(
        'Error',
        'Lead ID is missing.',
      );
      return;
    }

    if (!form.studentName.trim()) {
      Alert.alert(
        'Validation',
        'Student name is required.',
      );
      setActiveTab('student');
      return;
    }

    if (!form.studentMobile.trim()) {
      Alert.alert(
        'Validation',
        'Student mobile is required.',
      );
      setActiveTab('student');
      return;
    }

    try {
      setSaving(true);

      const payload: UpdateLeadPayload = {
        studentName:
          form.studentName.trim(),

        studentMobile:
          form.studentMobile.trim(),

        parentMobile:
          form.parentMobile.trim(),

        email:
          form.email.trim(),

        stateId:
          form.stateId,

        cityId:
          form.cityId,

        districtId:
          form.districtId,

        talukaId:
          form.talukaId,

        casteId:
          form.casteId,

        gender:
          form.gender,

        remarks:
          form.remarks.trim(),

        academic:
          form.academic,

        preferences:
          form.preferences,

        leadJourney:
          form.leadJourney,

        leadDocuments:
          form.leadDocuments,

        submittedDocumentTypeIds:
          form.submittedDocumentTypeIds,
      };

      console.log(
        'UPDATE LEAD PAYLOAD:',
        JSON.stringify(
          payload,
          null,
          2,
        ),
      );

      await updateLead(
        String(leadId),
        payload,
      );

      Alert.alert(
        'Success',
        'Lead updated successfully.',
        [
          {
            text: 'OK',
            onPress: () =>
              navigation.goBack(),
          },
        ],
      );
    } catch (error: any) {
      console.error(
        'Update lead error:',
        error?.response?.data || error,
      );

      const message =
        error?.response?.data?.message ||
        error?.response?.data?.error ||
        'Unable to update lead.';

      Alert.alert(
        'Update Lead Failed',
        message,
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator
          size="large"
          color="#FF8A3D"
        />

        <Text style={styles.loadingText}>
          Loading lead...
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <EditLeadHeader
        title="Edit Lead"
        onSavePress={handleUpdate}
      />

      <EditLeadTabs
        activeTab={activeTab}
        onChange={setActiveTab}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {activeTab === 'student' && (
          <StudentDetailsTab
            form={form}
            dropdowns={dropdowns}
            updateForm={updateForm}
            updateJourney={updateJourney}
            updatePreference={
              updatePreference
            }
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
            updateDocuments={
              updateDocuments
            }
          />
        )}
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[
            styles.saveButton,
            saving && styles.disabledButton,
          ]}
          onPress={handleUpdate}
          disabled={saving}
          activeOpacity={0.8}
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.saveButtonText}>
              Edit Lead
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

/* =========================================================
   MAP API RESPONSE → FORM
========================================================= */

function mapApiLeadToForm(
  lead: any,
): LeadFormState {
  const preference =
    lead?.preferences?.[0];

  const academic =
    lead?.academic || {};

  const journey =
    lead?.leadJourney || {};

  return {
    studentName:
      lead?.studentName ?? '',

    studentMobile:
      lead?.studentMobile ?? '',

    parentMobile:
      lead?.parentMobile ?? '',

    email:
      lead?.email ?? '',

    stateId:
      Number(lead?.stateId ?? 0),

    cityId:
      Number(lead?.cityId ?? 0),

    districtId:
      Number(lead?.districtId ?? 0),

    talukaId:
      Number(lead?.talukaId ?? 0),

    casteId:
      Number(lead?.casteId ?? 0),

    gender:
      Number(lead?.gender ?? 0),

    remarks:
      lead?.remarks ?? '',

    academic: {
      tenthPercentage:
        Number(
          academic.tenthPercentage ?? 0,
        ),

      twelthPercentage:
        Number(
          academic.twelthPercentage ?? 0,
        ),

      diplomaPercentage:
        Number(
          academic.diplomaPercentage ?? 0,
        ),

      graduationPercentage:
        Number(
          academic.graduationPercentage ?? 0,
        ),

      hscPcmTotal:
        Number(
          academic.hscPcmTotal ?? 0,
        ),

      hscPmsTotal:
        Number(
          academic.hscPmsTotal ?? 0,
        ),

      jeeScore:
        Number(
          academic.jeeScore ?? 0,
        ),

      cetPcmScore:
        Number(
          academic.cetPcmScore ?? 0,
        ),

      diplomaStreamId:
        Number(
          academic.diplomaStreamId ?? 0,
        ),

      entranceExamId:
        Number(
          academic.entranceExamId ?? 0,
        ),

      entranceExamPercentile:
        Number(
          academic.entranceExamPercentile ?? 0,
        ),

      lastInstitute:
        academic.lastInstitute ?? '',

      comment:
        academic.comment ?? '',
    },

    preferences: [
      {
        preferenceId:
          preference?.preferenceId ??
          createPreferenceId(),

        courseId:
          Number(
            preference?.courseId ?? 0,
          ),

        programIds:
          Array.isArray(
            preference?.programIds,
          )
            ? preference.programIds.map(
                Number,
              )
            : [],

        shiftId:
          Number(
            preference?.shiftId ?? 0,
          ),

        admissionTypeId:
          Number(
            preference?.admissionTypeId ?? 0,
          ),

        admissionCategoryId:
          Number(
            preference?.admissionCategoryId ?? 0,
          ),

        escalationCallId:
          Number(
            preference?.escalationCallId ?? 0,
          ),
      },
    ],

    leadJourney: {
      channelId:
        Number(
          journey?.channelId ?? 0,
        ),

      sourceIds:
        Array.isArray(
          journey?.sourceIds,
        )
          ? journey.sourceIds.map(Number)
          : [],

      leadStatusMasterId:
        Number(
          journey?.leadStatusMasterId ?? 0,
        ),

      subStatusId:
        Number(
          journey?.subStatusId ?? 0,
        ),

      leadOwnerId:
        Number(
          journey?.leadOwnerId ?? 0,
        ),

      sendEmail:
        Boolean(
          journey?.sendEmail,
        ),

      sendSms:
        Boolean(
          journey?.sendSms,
        ),

      enquiredForId:
        Number(
          journey?.enquiredForId ?? 0,
        ),

      notes:
        journey?.notes ?? '',

      uniqueSourceId:
        Number(
          journey?.uniqueSourceId ?? 0,
        ),

      nextActionAt:
        journey?.nextActionAt ??
        new Date().toISOString(),
    },

    leadDocuments:
      Array.isArray(
        lead?.leadDocuments,
      )
        ? lead.leadDocuments
        : [],

    submittedDocumentTypeIds:
      Array.isArray(
        lead?.submittedDocumentTypeIds,
      )
        ? lead.submittedDocumentTypeIds.map(
            Number,
          )
        : [],
  };
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },

  loader: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
  },

  loadingText: {
    marginTop: 12,
    color: '#64748B',
    fontSize: 14,
  },

  footer: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },

  saveButton: {
    height: 52,
    backgroundColor: '#FF8A3D',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },

  disabledButton: {
    opacity: 0.6,
  },

  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});