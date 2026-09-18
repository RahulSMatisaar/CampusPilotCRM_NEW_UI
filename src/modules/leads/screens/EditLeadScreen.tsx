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

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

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

  const [activeTab, setActiveTab] = useState('student');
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

      setForm(
        mapApiLeadToForm(apiLead),
      );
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
    setForm(previous => ({
      ...previous,
      ...patch,
    }));
  };

  const updateAcademic = (
    patch: Partial<
      LeadFormState['academic']
    >,
  ) => {
    setForm(previous => ({
      ...previous,
      academic: {
        ...previous.academic,
        ...patch,
      },
    }));
  };

  const updateJourney = (
    patch: Partial<
      LeadFormState['leadJourney']
    >,
  ) => {
    setForm(previous => ({
      ...previous,
      leadJourney: {
        ...previous.leadJourney,
        ...patch,
      },
    }));
  };

  const updatePreference = (
    patch: Partial<
      LeadFormState['preferences'][0]
    >,
  ) => {
    setForm(previous => ({
      ...previous,
      preferences: [
        {
          ...previous.preferences[0],
          ...patch,
        },
      ],
    }));
  };

  const updateDocuments = (
    ids: number[],
  ) => {
    setForm(previous => ({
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

      // WRAPPED payload — matches Leads/UpdateLead/{id} swagger.
      // Any ID field that is 0 becomes null, because the backend
      // treats 0 as an invalid ID for optional foreign keys.
      const payload: UpdateLeadPayload = {
        leadBasic: {
          studentName:
            form.studentName.trim(),

          studentMobile:
            form.studentMobile.trim(),

          parentMobile:
            form.parentMobile.trim(),

          email:
            form.email.trim(),

          stateId:
            form.stateId ||
            (null as any),

          cityId:
            form.cityId ||
            (null as any),

          districtId:
            form.districtId ||
            (null as any),

          talukaId:
            form.talukaId ||
            (null as any),

          gender:
            form.gender ||
            (null as any),

          remarks:
            form.remarks.trim(),

          casteId:
            form.casteId ||
            (null as any),
        },

        academic: {
          ...form.academic,

          diplomaStreamId:
            form.academic
              .diplomaStreamId || null,

          entranceExamId:
            form.academic
              .entranceExamId || null,

          entranceExamPercentile:
            form.academic
              .entranceExamPercentile ||
            null,
        } as any,

        preferences:
          form.preferences.map(p => ({
            ...p,

            shiftId:
              p.shiftId || null,

            admissionTypeId:
              p.admissionTypeId || null,

            admissionCategoryId:
              p.admissionCategoryId ||
              null,

            escalationCallId:
              p.escalationCallId || null,
          })) as any,

        leadJourney: {
          ...form.leadJourney,

          channelId:
            form.leadJourney
              .channelId || null,

          enquiredForId:
            form.leadJourney
              .enquiredForId || null,

          uniqueSourceId:
            form.leadJourney
              .uniqueSourceId || null,

          subStatusId:
            form.leadJourney
              .subStatusId || 0,

          nextActionAt: null,
        } as any,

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
        error?.response?.data ||
          error,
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

  /* =========================
     LOADING UI
  ========================= */

  if (loading) {
    return (
      <View style={styles.loader}>

        <View style={styles.loadingCard}>

          <View style={styles.loadingIcon}>
            <MaterialIcons
              name="edit-note"
              size={27}
              color="#18A66A"
            />
          </View>

          <ActivityIndicator
            size="small"
            color="#18A66A"
          />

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

      {/* HEADER */}
      <EditLeadHeader
        title="Edit Lead"
        onSavePress={handleUpdate}
      />

      {/* TABS */}
      <View style={styles.tabsWrapper}>
        <EditLeadTabs
          activeTab={activeTab}
          onChange={setActiveTab}
        />
      </View>

      {/* FORM CONTENT */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={
          styles.scrollContent
        }
        showsVerticalScrollIndicator={
          false
        }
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
            updateAcademic={
              updateAcademic
            }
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

      {/* BOTTOM ACTION */}
      <View style={styles.footer}>

        <TouchableOpacity
          style={[
            styles.saveButton,
            saving &&
              styles.disabledButton,
          ]}
          onPress={handleUpdate}
          disabled={saving}
          activeOpacity={0.85}
        >

          {saving ? (
            <>
              <ActivityIndicator
                color="#FFFFFF"
                size="small"
              />

              <Text
                style={styles.savingText}
              >
                Saving...
              </Text>
            </>
          ) : (
            <>
              <MaterialIcons
                name="check-circle-outline"
                size={20}
                color="#FFFFFF"
              />

              <Text
                style={styles.saveButtonText}
              >
                Edit Lead
              </Text>
            </>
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
      Number(
        lead?.stateId ?? 0,
      ),

    cityId:
      Number(
        lead?.cityId ?? 0,
      ),

    districtId:
      Number(
        lead?.districtId ?? 0,
      ),

    talukaId:
      Number(
        lead?.talukaId ?? 0,
      ),

    casteId:
      Number(
        lead?.casteId ?? 0,
      ),

    gender:
      Number(
        lead?.genderId ??
          lead?.gender ??
          0,
      ),

    remarks:
      lead?.remarks ?? '',

    academic: {
      tenthPercentage:
        Number(
          academic.tenthPercentage ??
            0,
        ),

      twelthPercentage:
        Number(
          academic.twelthPercentage ??
            0,
        ),

      diplomaPercentage:
        Number(
          academic.diplomaPercentage ??
            0,
        ),

      graduationPercentage:
        Number(
          academic.graduationPercentage ??
            0,
        ),

      hscPcmTotal:
        Number(
          academic.hscPcmTotal ??
            0,
        ),

      hscPmsTotal:
        Number(
          academic.hscPmsTotal ??
            0,
        ),

      jeeScore:
        Number(
          academic.jeeScore ??
            0,
        ),

      cetPcmScore:
        Number(
          academic.cetPcmScore ??
            0,
        ),

      diplomaStreamId:
        Number(
          academic.diplomaStreamId ??
            0,
        ),

      entranceExamId:
        Number(
          academic.entranceExamId ??
            0,
        ),

      entranceExamPercentile:
        Number(
          academic.entranceExamPercentile ??
            0,
        ),

      lastInstitute:
        academic.lastInstitute ??
        '',

      comment:
        academic.comment ??
        '',
    },

    preferences: [
      {
        preferenceId:
          preference?.preferenceId ??
          createPreferenceId(),

        courseId:
          Number(
            preference?.courseId ??
              0,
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
            preference?.shiftId ??
              0,
          ),

        admissionTypeId:
          Number(
            preference?.admissionTypeId ??
              0,
          ),

        admissionCategoryId:
          Number(
            preference?.admissionCategoryId ??
              0,
          ),

        escalationCallId:
          Number(
            preference?.escalationCallId ??
              0,
          ),
      },
    ],

    leadJourney: {
      channelId:
        Number(
          journey?.channelId ??
            0,
        ),

      sourceIds:
        Array.isArray(
          journey?.sourceIds,
        )
          ? journey.sourceIds.map(
              Number,
            )
          : [],

      leadStatusMasterId:
        Number(
          journey?.leadStatusMasterId ??
            0,
        ),

      subStatusId:
        Number(
          journey?.subStatusId ??
            0,
        ),

      leadOwnerId:
        Number(
          journey?.leadOwnerId ??
            0,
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
          journey?.enquiredForId ??
            0,
        ),

      notes:
        journey?.notes ?? '',

      uniqueSourceId:
        Number(
          journey?.uniqueSourceId ??
            0,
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
    backgroundColor: '#F4F7F6',
  },

  scrollView: {
    flex: 1,
  },

  scrollContent: {
    paddingTop: 8,
    paddingBottom: 24,
  },

  tabsWrapper: {
    backgroundColor: '#FFFFFF',

    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,

    borderBottomWidth: 1,
    borderBottomColor: '#E8ECEA',
  },

  /* =========================
     LOADING
  ========================= */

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
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.06,
    shadowRadius: 12,

    elevation: 3,
  },

  loadingIcon: {
    width: 56,
    height: 56,

    borderRadius: 18,

    backgroundColor: '#EAF8F1',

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

  /* =========================
     FOOTER
  ========================= */

  footer: {
    backgroundColor: '#FFFFFF',

    paddingHorizontal: 16,
    paddingTop: 11,
    paddingBottom: 14,

    borderTopWidth: 1,
    borderTopColor: '#E3E8E5',

    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: -3,
    },
    shadowOpacity: 0.05,
    shadowRadius: 9,

    elevation: 8,
  },

  saveButton: {
    height: 52,

    borderRadius: 14,

    backgroundColor: '#18A66A',

    flexDirection: 'row',

    alignItems: 'center',
    justifyContent: 'center',

    shadowColor: '#18A66A',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.18,
    shadowRadius: 8,

    elevation: 4,
  },

  disabledButton: {
    opacity: 0.65,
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