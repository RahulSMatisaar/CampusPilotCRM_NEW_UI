import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  Text,
  TextInput,
} from 'react-native';

import LeadDropdown from './LeadDropdown';
import SelectionModal, {
  SelectionOption,
} from './SelectionModal';

import { DropdownResponse } from '../../../api/leadApi';
import { LeadFormState } from '../types/leadForm';

interface Props {
  form: LeadFormState;

  dropdowns: DropdownResponse;

  updateForm: (
    patch: Partial<LeadFormState>,
  ) => void;

  updateJourney: (
    patch: Partial<LeadFormState['leadJourney']>,
  ) => void;

  updatePreference: (
    patch: Partial<LeadFormState['preferences'][0]>,
  ) => void;
}

/*
 * Gender is not coming from GetMultiple,
 * so keep these as local options.
 *
 * These IDs should match the backend gender enum.
 */
const genderOptions: SelectionOption[] = [
  {
    id: 1,
    label: 'Male',
  },
  {
    id: 2,
    label: 'Female',
  },
  {
    id: 3,
    label: 'Other',
  },
];

/*
 * Convert backend dropdown response into
 * SelectionModal format.
 */
const getOptions = (
  dropdowns: DropdownResponse,
  key: string,
): SelectionOption[] => {
  const provider = dropdowns?.[key];

  if (!provider?.success || !provider.data) {
    return [];
  }

  return provider.data.map(
    (item: {
      id: number | string;
      name: string;
    }) => ({
      id: item.id,
      label: item.name,
    }),
  );
};

export default function StudentDetailsTab({
  form,
  dropdowns,
  updateForm,
  updateJourney,
  updatePreference,
}: Props) {
  const [modal, setModal] = useState<string | null>(
    null,
  );

  /*
   * ================================
   * BACKEND DROPDOWNS
   * ================================
   */

  const cityOptions = getOptions(
    dropdowns,
    'City',
  );

  const districtOptions = getOptions(
    dropdowns,
    'District',
  );

  const talukaOptions = getOptions(
    dropdowns,
    'Taluka',
  );

  const courseOptions = getOptions(
    dropdowns,
    'Course',
  );

  const programOptions = getOptions(
    dropdowns,
    'Program',
  );

  const shiftOptions = getOptions(
    dropdowns,
    'Shift',
  );

  const channelOptions = getOptions(
    dropdowns,
    'Channel',
  );

  const sourceOptions = getOptions(
    dropdowns,
    'Source',
  );

  const statusOptions = getOptions(
    dropdowns,
    'LeadStatus',
  );

  const subStatusOptions = getOptions(
    dropdowns,
    'SubStatus',
  );

  const ownerOptions = getOptions(
    dropdowns,
    'Users',
  );

  const enquiryOptions = getOptions(
    dropdowns,
    'EnquiryFor',
  );

  /*
   * Caste and State are currently not included
   * in the GetMultiple key list supplied by backend.
   *
   * Therefore we keep empty arrays here until the
   * backend provides these through GetMultiple or
   * confirms the exact IDs.
   */
  const stateOptions: SelectionOption[] =
    getOptions(dropdowns, 'State');

  const casteOptions: SelectionOption[] =
    getOptions(dropdowns, 'Caste');

  /*
   * First preference.
   *
   * API payload supports multiple preferences,
   * but the current UI edits the first preference.
   */
  const preference =
    form.preferences?.[0];

  /*
   * ================================
   * DISPLAY SELECTED NAME
   * ================================
   */

  const selectedName = (
    options: SelectionOption[],
    id?: number | string | null,
  ): string => {
    if (
      id === undefined ||
      id === null ||
      id === '' ||
      Number(id) === 0
    ) {
      return '';
    }

    return (
      options.find(
        (item: SelectionOption) =>
          String(item.id) === String(id),
      )?.label || ''
    );
  };

  /*
   * ================================
   * DROPDOWN SELECTION
   * ================================
   */

  const selectOption = (
    option: SelectionOption,
  ) => {
    switch (modal) {
      case 'gender':
        updateForm({
          gender: Number(option.id),
        });
        break;

      case 'state':
        /*
         * Selecting a state clears dependent
         * location fields.
         */
        updateForm({
          stateId: Number(option.id),
          cityId: 0,
          districtId: 0,
          talukaId: 0,
        });
        break;

      case 'city':
        updateForm({
          cityId: Number(option.id),
        });
        break;

      case 'district':
        updateForm({
          districtId: Number(option.id),
        });
        break;

      case 'taluka':
        updateForm({
          talukaId: Number(option.id),
        });
        break;

      case 'caste':
        updateForm({
          casteId: Number(option.id),
        });
        break;

      case 'course':
        updatePreference({
          courseId: Number(option.id),
        });
        break;

      case 'program':
        updatePreference({
          programIds: [
            Number(option.id),
          ],
        });
        break;

      case 'shift':
        updatePreference({
          shiftId: Number(option.id),
        });
        break;

      case 'channel':
        updateJourney({
          channelId: Number(option.id),
        });
        break;

      case 'source':
        updateJourney({
          sourceIds: [
            Number(option.id),
          ],
        });
        break;

      case 'status':
        updateJourney({
          leadStatusMasterId:
            Number(option.id),
        });
        break;

      case 'subStatus':
        updateJourney({
          subStatusId:
            Number(option.id),
        });
        break;

      case 'owner':
        updateJourney({
          leadOwnerId:
            Number(option.id),
        });
        break;

      case 'enquiry':
        updateJourney({
          enquiredForId:
            Number(option.id),
        });
        break;

      default:
        break;
    }

    setModal(null);
  };

  /*
   * ================================
   * MODAL HELPER
   * ================================
   */

  const renderModal = (
    modalKey: string,
    title: string,
    options: SelectionOption[],
    selectedId?: number | string | null,
  ) => (
    <SelectionModal
      visible={modal === modalKey}
      title={title}
      options={options}
      selectedId={selectedId}
      onClose={() => setModal(null)}
      onSelect={selectOption}
    />
  );

  return (
    <View style={styles.container}>

      {/* =====================================
          STUDENT INFORMATION
      ====================================== */}

      <Text style={styles.sectionTitle}>
        Student Information
      </Text>

      <Field
        label="Student Name"
        required
        value={form.studentName}
        onChangeText={(value: string) =>
          updateForm({
            studentName: value,
          })
        }
        placeholder="Enter student name"
      />

      <Field
        label="Student Mobile"
        required
        value={form.studentMobile}
        onChangeText={(value: string) =>
          updateForm({
            studentMobile: value,
          })
        }
        placeholder="Enter student mobile"
        keyboardType="phone-pad"
      />

      <Field
        label="Parent Mobile"
        value={form.parentMobile}
        onChangeText={(value: string) =>
          updateForm({
            parentMobile: value,
          })
        }
        placeholder="Enter parent mobile"
        keyboardType="phone-pad"
      />

      <Field
        label="Email"
        value={form.email}
        onChangeText={(value: string) =>
          updateForm({
            email: value,
          })
        }
        placeholder="Enter email"
        keyboardType="email-address"
        autoCapitalize="none"
      />

      {/* =====================================
          GENDER
      ====================================== */}

      <LeadDropdown
        label="Gender"
        value={selectedName(
          genderOptions,
          form.gender,
        )}
        onPress={() =>
          setModal('gender')
        }
      />

      {/* =====================================
          CASTE
      ====================================== */}

      <LeadDropdown
        label="Caste"
        value={selectedName(
          casteOptions,
          form.casteId,
        )}
        onPress={() =>
          setModal('caste')
        }
      />

      {/* =====================================
          LOCATION
      ====================================== */}

      <Text style={styles.sectionTitle}>
        Location
      </Text>

      <LeadDropdown
        label="State"
        value={selectedName(
          stateOptions,
          form.stateId,
        )}
        onPress={() =>
          setModal('state')
        }
      />

      <LeadDropdown
        label="City"
        value={selectedName(
          cityOptions,
          form.cityId,
        )}
        onPress={() =>
          setModal('city')
        }
      />

      <LeadDropdown
        label="District"
        value={selectedName(
          districtOptions,
          form.districtId,
        )}
        onPress={() =>
          setModal('district')
        }
      />

      <LeadDropdown
        label="Taluka"
        value={selectedName(
          talukaOptions,
          form.talukaId,
        )}
        onPress={() =>
          setModal('taluka')
        }
      />

      {/* =====================================
          COURSE PREFERENCE
      ====================================== */}

      <Text style={styles.sectionTitle}>
        Course Preference
      </Text>

      <LeadDropdown
        label="Preferred Course"
        value={selectedName(
          courseOptions,
          preference?.courseId,
        )}
        onPress={() =>
          setModal('course')
        }
      />

      <LeadDropdown
        label="Program"
        value={selectedName(
          programOptions,
          preference?.programIds?.[0],
        )}
        onPress={() =>
          setModal('program')
        }
      />

      <LeadDropdown
        label="Shift"
        value={selectedName(
          shiftOptions,
          preference?.shiftId,
        )}
        onPress={() =>
          setModal('shift')
        }
      />

      {/* =====================================
          LEAD JOURNEY
      ====================================== */}

      <Text style={styles.sectionTitle}>
        Lead Journey
      </Text>

      <LeadDropdown
        label="Channel"
        value={selectedName(
          channelOptions,
          form.leadJourney.channelId,
        )}
        onPress={() =>
          setModal('channel')
        }
      />

      <LeadDropdown
        label="Source"
        value={selectedName(
          sourceOptions,
          form.leadJourney.sourceIds?.[0],
        )}
        onPress={() =>
          setModal('source')
        }
      />

      <LeadDropdown
        label="Status"
        value={selectedName(
          statusOptions,
          form.leadJourney
            .leadStatusMasterId,
        )}
        onPress={() =>
          setModal('status')
        }
      />

      <LeadDropdown
        label="Sub Status"
        value={selectedName(
          subStatusOptions,
          form.leadJourney.subStatusId,
        )}
        onPress={() =>
          setModal('subStatus')
        }
      />

      <LeadDropdown
        label="Lead Owner"
        value={selectedName(
          ownerOptions,
          form.leadJourney.leadOwnerId,
        )}
        onPress={() =>
          setModal('owner')
        }
      />

      <LeadDropdown
        label="Enquired For"
        value={selectedName(
          enquiryOptions,
          form.leadJourney.enquiredForId,
        )}
        onPress={() =>
          setModal('enquiry')
        }
      />

      {/* =====================================
          ADDITIONAL INFORMATION
      ====================================== */}

      <Field
        label="Additional Information"
        value={form.remarks}
        onChangeText={(value: string) =>
          updateForm({
            remarks: value,
          })
        }
        placeholder="Enter additional notes or comments"
        multiline
      />

      {/* =====================================
          MODALS
      ====================================== */}

      {renderModal(
        'gender',
        'Select Gender',
        genderOptions,
        form.gender,
      )}

      {renderModal(
        'state',
        'Select State',
        stateOptions,
        form.stateId,
      )}

      {renderModal(
        'city',
        'Select City',
        cityOptions,
        form.cityId,
      )}

      {renderModal(
        'district',
        'Select District',
        districtOptions,
        form.districtId,
      )}

      {renderModal(
        'taluka',
        'Select Taluka',
        talukaOptions,
        form.talukaId,
      )}

      {renderModal(
        'caste',
        'Select Caste',
        casteOptions,
        form.casteId,
      )}

      {renderModal(
        'course',
        'Select Course',
        courseOptions,
        preference?.courseId || 0,
      )}

      {renderModal(
        'program',
        'Select Program',
        programOptions,
        preference?.programIds?.[0] || 0,
      )}

      {renderModal(
        'shift',
        'Select Shift',
        shiftOptions,
        preference?.shiftId || 0,
      )}

      {renderModal(
        'channel',
        'Select Channel',
        channelOptions,
        form.leadJourney.channelId,
      )}

      {renderModal(
        'source',
        'Select Source',
        sourceOptions,
        form.leadJourney
          .sourceIds?.[0] || 0,
      )}

      {renderModal(
        'status',
        'Select Status',
        statusOptions,
        form.leadJourney
          .leadStatusMasterId,
      )}

      {renderModal(
        'subStatus',
        'Select Sub Status',
        subStatusOptions,
        form.leadJourney
          .subStatusId,
      )}

      {renderModal(
        'owner',
        'Select Lead Owner',
        ownerOptions,
        form.leadJourney
          .leadOwnerId,
      )}

      {renderModal(
        'enquiry',
        'Select Enquired For',
        enquiryOptions,
        form.leadJourney
          .enquiredForId,
      )}
    </View>
  );
}

/* =========================================================
   FIELD
========================================================= */

interface FieldProps {
  label: string;

  required?: boolean;

  value: string;

  onChangeText: (
    value: string,
  ) => void;

  placeholder?: string;

  keyboardType?:
    | 'default'
    | 'email-address'
    | 'phone-pad'
    | 'numeric'
    | 'decimal-pad';

  multiline?: boolean;

  autoCapitalize?:
    | 'none'
    | 'sentences'
    | 'words'
    | 'characters';
}

function Field({
  label,
  required = false,
  value,
  onChangeText,
  placeholder,
  keyboardType = 'default',
  multiline = false,
  autoCapitalize = 'sentences',
}: FieldProps) {
  return (
    <View style={styles.fieldContainer}>

      <Text style={styles.label}>
        {label}

        {required && (
          <Text style={styles.required}>
            {' '}*
          </Text>
        )}
      </Text>

      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#94A3B8"
        keyboardType={keyboardType}
        multiline={multiline}
        autoCapitalize={autoCapitalize}
        style={[
          styles.input,
          multiline &&
            styles.multiline,
        ]}
      />

    </View>
  );
}

/* =========================================================
   STYLES
========================================================= */

const styles = StyleSheet.create({
  container: {
    padding: 12,
    paddingBottom: 30,
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    marginTop: 8,
    marginBottom: 14,
  },

  fieldContainer: {
    marginBottom: 16,
  },

  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 6,
  },

  required: {
    color: '#EF4444',
  },

  input: {
    height: 50,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    paddingHorizontal: 12,
    color: '#111827',
    fontSize: 14,
  },

  multiline: {
    height: 110,
    paddingTop: 12,
    textAlignVertical: 'top',
  },
});