import React, { useState, useEffect } from 'react';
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

import {
  DropdownResponse,
  getLookupDropdown,
  getSubStatusesForStatus,
  normalizeDropdown,
} from '../../../api/leadApi';

import { LeadFormState } from '../types/leadForm';
import { validateEmail } from '../../../utils/emailValidation';

interface Props {
  form: LeadFormState;
  dropdowns: DropdownResponse;
  updateForm: (patch: Partial<LeadFormState>) => void;
  updateJourney: (
    patch: Partial<LeadFormState['leadJourney']>,
  ) => void;
  updatePreference: (
    patch: Partial<LeadFormState['preferences'][0]>,
  ) => void;
  showValidationErrors?: boolean;
  onPreferredCourseLayout?: (y: number) => void;
  onSubStatusLayout?: (y: number) => void;
  onStatusLayout?: (y: number) => void;
  onStudentFieldLayout?: (field: string, y: number) => void;
}

/*
 * Gender options now come from the API (Dropdown key "Gender").
 * This list is ONLY a safety net used when the API returns no
 * genders, so the form is never blocked. IDs match the master table.
 */
const FALLBACK_GENDER_OPTIONS: SelectionOption[] = [
  { id: 1, label: 'Male' },
  { id: 2, label: 'Female' },
  { id: 3, label: 'Other' },
];

const toOptions = (list: any[]): SelectionOption[] =>
  (list || []).map((item) => ({
    id: item.id,
    label: item.name,
  }));

const getStaticOptions = (
  dropdowns: DropdownResponse,
  key: string,
): SelectionOption[] => {
  const provider = dropdowns?.[key];
  if (!provider) return [];
  const data = provider.data ?? normalizeDropdown(provider);
  return toOptions(data as any[]);
};

/* =========================================================
   VALIDATION HELPERS
========================================================= */

const NAME_REGEX = /^[a-zA-Z\s.'-]+$/;
const MOBILE_REGEX = /^\d{10}$/;
// EMAIL_REGEX removed — using validateEmail() from utils

const getStudentNameError = (v: string): string | null => {
  const t = (v || '').trim();
  if (!t) return 'Student name is required.';
  if (!NAME_REGEX.test(t))
    return 'Name can only contain letters, spaces, . \' -';
  return null;
};

const getStudentMobileError = (v: string): string | null => {
  const t = (v || '').trim();
  if (!t) return 'Student mobile is required.';
  if (!/^\d{10}$/.test(t)) return 'Mobile must be a valid 10-digit number.';
  return null;
};

const getParentMobileError = (v: string): string | null => {
  const value = (v || '').trim();
  if (!value) return null;
  if (!/^\d{10}$/.test(value))
    return 'Parent mobile must be a valid 10-digit number.';
  return null;
};

const getEmailError = (v: string): string | null => {
  const t = (v || '').trim();
  if (!t) return null;
  return validateEmail(t);
};


/* =========================================================
   COMPONENT
========================================================= */

export default function StudentDetailsTab({
  form,
  dropdowns,
  updateForm,
  updateJourney,
  updatePreference,
  showValidationErrors = false,
  onPreferredCourseLayout,
  onSubStatusLayout,
  onStatusLayout,
  onStudentFieldLayout,
}: Props) {
  const [modal, setModal] = useState<string | null>(null);
  const apiGenderOptions = getStaticOptions(dropdowns, 'Gender');
  const genderOptions =
    apiGenderOptions.length > 0
      ? apiGenderOptions
      : FALLBACK_GENDER_OPTIONS;

  /* ---- touched state (Option C) ---- */
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const markTouched = (key: string) =>
    setTouched((prev) => ({ ...prev, [key]: true }));

  /* ---- static from GetMultiple ---- */

  const casteOptions = getStaticOptions(dropdowns, 'Caste');
  const stateOptions = getStaticOptions(dropdowns, 'State');
  const courseOptions = getStaticOptions(dropdowns, 'Course');
  const shiftOptions = getStaticOptions(dropdowns, 'Shift');
  const channelOptions = getStaticOptions(dropdowns, 'Channel');
  const statusOptions = getStaticOptions(dropdowns, 'LeadStatus');
  const ownerOptions = getStaticOptions(dropdowns, 'Users');
  const enquiryOptions = getStaticOptions(dropdowns, 'Expertise');

  /* ---- cascading (local state) ---- */

  const [districtOptions, setDistrictOptions] = useState<SelectionOption[]>([]);
  const [cityOptions, setCityOptions] = useState<SelectionOption[]>([]);
  const [talukaOptions, setTalukaOptions] = useState<SelectionOption[]>([]);
  const [programOptions, setProgramOptions] = useState<SelectionOption[]>([]);
  const [sourceOptions, setSourceOptions] = useState<SelectionOption[]>([]);
  const [subStatusOptions, setSubStatusOptions] = useState<SelectionOption[]>([]);

  /* ---- cascading effects (unchanged) ---- */

  useEffect(() => {
    let cancel = false;
    (async () => {
      if (!form.stateId) {
        if (!cancel) {
          setDistrictOptions([]);
          setCityOptions([]);
        }
        return;
      }
      const [d, c] = await Promise.all([
        getLookupDropdown('District', form.stateId),
        getLookupDropdown('CityByState', form.stateId),
      ]);
      if (!cancel) {
        setDistrictOptions(toOptions(d));
        setCityOptions(toOptions(c));
      }
    })();
    return () => {
      cancel = true;
    };
  }, [form.stateId]);

  useEffect(() => {
    let cancel = false;
    (async () => {
      if (!form.districtId) {
        if (!cancel) setTalukaOptions([]);
        return;
      }
      const t = await getLookupDropdown('Taluka', form.districtId);
      if (!cancel) setTalukaOptions(toOptions(t));
    })();
    return () => {
      cancel = true;
    };
  }, [form.districtId]);

  const courseId = form.preferences?.[0]?.courseId ?? 0;
  useEffect(() => {
    let cancel = false;
    (async () => {
      if (!courseId) {
        if (!cancel) setProgramOptions([]);
        return;
      }
      const p = await getLookupDropdown('Program', courseId);
      if (!cancel) setProgramOptions(toOptions(p));
    })();
    return () => {
      cancel = true;
    };
  }, [courseId]);

  const channelId = form.leadJourney?.channelId ?? 0;
  useEffect(() => {
    let cancel = false;
    (async () => {
      if (!channelId) {
        if (!cancel) setSourceOptions([]);
        return;
      }
      const s = await getLookupDropdown('Source', channelId);
      if (!cancel) setSourceOptions(toOptions(s));
    })();
    return () => {
      cancel = true;
    };
  }, [channelId]);

  const statusId = form.leadJourney?.leadStatusMasterId ?? 0;
  useEffect(() => {
    let cancel = false;
    (async () => {
      if (!statusId) {
        if (!cancel) setSubStatusOptions([]);
        return;
      }
      console.log('[StudentDetailsTab] Fetching sub-statuses for statusId:', statusId);
      const ss = await getSubStatusesForStatus(statusId);
      console.log(' [StudentDetailsTab] Sub-statuses received for statusId', statusId, ':', ss);
      if (!cancel) setSubStatusOptions(toOptions(ss));
    })();
    return () => {
      cancel = true;
    };
  }, [statusId]);

  /* ---- computed errors (only show after touched) ---- */

  const studentNameError = getStudentNameError(form.studentName);
  const studentMobileError = getStudentMobileError(form.studentMobile);
  const emailError = getEmailError(form.email);
  const parentMobileError = getParentMobileError(form.parentMobile);

  const showStudentNameError = (touched.studentName || showValidationErrors) ? studentNameError : null;
  const showStudentMobileError = (touched.studentMobile || showValidationErrors) ? studentMobileError : null;
  const showEmailError = (touched.email || showValidationErrors) ? emailError : null;
  const showParentMobileError = (touched.parentMobile || showValidationErrors) ? parentMobileError : null;

  const preference = form.preferences?.[0];

  const selectedName = (
    options: SelectionOption[],
    id?: number | string | null,
  ): string => {
    if (id === undefined || id === null || id === '' || Number(id) === 0) {
      return '';
    }
    return options.find((item) => String(item.id) === String(id))?.label || '';
  };

  const selectOption = (option: SelectionOption) => {
    switch (modal) {
      case 'gender':
        updateForm({ gender: Number(option.id) });
        break;
      case 'state':
        updateForm({
          stateId: Number(option.id),
          cityId: 0,
          districtId: 0,
          talukaId: 0,
        });
        break;
      case 'city':
        updateForm({ cityId: Number(option.id) });
        break;
      case 'district':
        updateForm({ districtId: Number(option.id), talukaId: 0 });
        break;
      case 'taluka':
        updateForm({ talukaId: Number(option.id) });
        break;
      case 'caste':
        updateForm({ casteId: Number(option.id) });
        break;
      case 'course':
        updatePreference({ courseId: Number(option.id), programIds: [] });
        break;
      case 'program':
        updatePreference({ programIds: [Number(option.id)] });
        break;
      case 'shift':
        updatePreference({ shiftId: Number(option.id) });
        break;
      case 'channel':
        updateJourney({ channelId: Number(option.id), sourceIds: [] });
        break;
      case 'source':
        updateJourney({ sourceIds: [Number(option.id)] });
        break;
      case 'status': {
        const newStatusId = Number(option.id);
        const currentStatusId = Number(form.leadJourney.leadStatusMasterId || 0);
        console.log(' [StudentDetailsTab] Status Selected:', {
          id: newStatusId,
          name: option.label,
        });
        if (newStatusId !== currentStatusId) {
          updateJourney({
            leadStatusMasterId: newStatusId,
            subStatusId: 0,
          });
        } else {
          updateJourney({ leadStatusMasterId: newStatusId });
        }
        break;
      }
      case 'subStatus': {
        const newSubStatusId = Number(option.id);
        console.log(' [StudentDetailsTab] SubStatus Selected:', {
          id: newSubStatusId,
          name: option.label,
        });
        updateJourney({ subStatusId: newSubStatusId });
        break;
      }
      case 'owner':
        updateJourney({ leadOwnerId: Number(option.id) });
        break;
      case 'enquiry':
        updateJourney({ enquiredForId: Number(option.id) });
        break;
      default:
        break;
    }
    setModal(null);
  };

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

      {/* STUDENT INFORMATION */}

      <Text style={styles.sectionTitle}>Student Information</Text>

      <Field
        label="Student Name"
        required
        value={form.studentName}
        onChangeText={(v) =>
          updateForm({ studentName: v.replace(/[0-9]/g, '') })
        }
        onBlur={() => markTouched('studentName')}
        onLayoutY={(y) => onStudentFieldLayout?.('studentName', y)}
        placeholder="Enter student name"
        error={showStudentNameError}
      />

      <Field
        label="Student Mobile"
        required
        value={form.studentMobile}
        onChangeText={(v) =>
          updateForm({
            studentMobile: v.replace(/\D/g, '').slice(0, 10),
          })
        }
        onBlur={() => markTouched('studentMobile')}
        onLayoutY={(y) => onStudentFieldLayout?.('studentMobile', y)}
        placeholder="Enter student mobile"
        keyboardType="phone-pad"
        error={showStudentMobileError}
      />

      <Field
        label="Parent Mobile"
        value={form.parentMobile}
        onChangeText={(v) =>
          updateForm({
            parentMobile: v.replace(/\D/g, '').slice(0, 10),
          })
        }
        onBlur={() => markTouched('parentMobile')}
        onLayoutY={(y) => onStudentFieldLayout?.('parentMobile', y)}
        placeholder="Enter parent mobile"
        keyboardType="phone-pad"
        error={showParentMobileError}
      />

      <Field
        label="Email"
        value={form.email}
        onChangeText={(v) =>
          // Strip uppercase as the user types → strict lowercase-only email.
          updateForm({ email: v.replace(/[A-Z]/g, '') })
        }
        onBlur={() => markTouched('email')}
        onLayoutY={(y) => onStudentFieldLayout?.('email', y)}
        placeholder="Enter email"
        keyboardType="email-address"
        autoCapitalize="none"
        error={showEmailError}
      />

      <LeadDropdown
        label="Gender"
        value={selectedName(genderOptions, form.gender)}
        onPress={() => setModal('gender')}
      />

      <LeadDropdown
        label="Caste"
        value={selectedName(casteOptions, form.casteId)}
        onPress={() => setModal('caste')}
      />

      {/* LOCATION */}

      <Text style={styles.sectionTitle}>Location</Text>

      <LeadDropdown
        label="State"
        value={selectedName(stateOptions, form.stateId)}
        onPress={() => setModal('state')}
      />

      <LeadDropdown
        label="District"
        value={selectedName(districtOptions, form.districtId)}
        onPress={() => setModal('district')}
      />

      <LeadDropdown
        label="Taluka"
        value={selectedName(talukaOptions, form.talukaId)}
        onPress={() => setModal('taluka')}
      />

      <LeadDropdown
        label="City"
        value={selectedName(cityOptions, form.cityId)}
        onPress={() => setModal('city')}
      />

      <View
        onLayout={(event) =>
          onPreferredCourseLayout?.(event.nativeEvent.layout.y)
        }
      >

      <Text style={styles.sectionTitle}>Course Preference</Text>

      <LeadDropdown
        label="Preferred Course"
        required
        value={selectedName(courseOptions, preference?.courseId)}
        onPress={() => setModal('course')}
        error={(showValidationErrors || touched.preferredCourse) && !preference?.courseId ? 'Preferred course is required.' : null}
      />

      <LeadDropdown
        label="Program"
        value={selectedName(programOptions, preference?.programIds?.[0])}
        onPress={() => setModal('program')}
      />

      <LeadDropdown
        label="Shift"
        value={selectedName(shiftOptions, preference?.shiftId)}
        onPress={() => setModal('shift')}
      />

      </View>
      {/* LEAD JOURNEY */}

      <Text style={styles.sectionTitle}>Lead Journey</Text>

      <LeadDropdown
        label="Channel"
        value={selectedName(channelOptions, form.leadJourney.channelId)}
        onPress={() => setModal('channel')}
      />

      <LeadDropdown
        label="Source"
        value={selectedName(sourceOptions, form.leadJourney.sourceIds?.[0])}
        onPress={() => setModal('source')}
      />

      <View
        onLayout={(event) =>
          onStatusLayout?.(event.nativeEvent.layout.y)
        }
      >
        <LeadDropdown
          label="Status"
          required
          value={selectedName(statusOptions, form.leadJourney.leadStatusMasterId)}
          onPress={() => setModal('status')}
          error={
            showValidationErrors && !form.leadJourney.leadStatusMasterId
              ? 'Lead Status is required.'
              : null
          }
        />
      </View>

      <View
        onLayout={(event) =>
          onSubStatusLayout?.(event.nativeEvent.layout.y)
        }
      >
        <LeadDropdown
          label="Sub Status"
          required
          value={selectedName(subStatusOptions, form.leadJourney.subStatusId)}
          onPress={() => setModal('subStatus')}
          error={
            showValidationErrors &&
            !form.leadJourney.subStatusId
              ? 'Sub-status is required.'
              : null
          }
        />
      </View>

      <LeadDropdown
        label="Lead Owner"
        value={selectedName(ownerOptions, form.leadJourney.leadOwnerId)}
        onPress={() => setModal('owner')}
      />

      <LeadDropdown
        label="Enquired For"
        value={selectedName(enquiryOptions, form.leadJourney.enquiredForId)}
        onPress={() => setModal('enquiry')}
      />

      <Field
        label="Additional Information"
        value={form.remarks}
        onChangeText={(v) => updateForm({ remarks: v })}
        placeholder="Enter additional notes or comments"
        multiline
      />

      {renderModal('gender', 'Select Gender', genderOptions, form.gender)}
      {renderModal('state', 'Select State', stateOptions, form.stateId)}
      {renderModal('district', 'Select District', districtOptions, form.districtId)}
      {renderModal('taluka', 'Select Taluka', talukaOptions, form.talukaId)}
      {renderModal('city', 'Select City', cityOptions, form.cityId)}
      {renderModal('caste', 'Select Caste', casteOptions, form.casteId)}
      {renderModal('course', 'Select Course', courseOptions, preference?.courseId || 0)}
      {renderModal('program', 'Select Program', programOptions, preference?.programIds?.[0] || 0)}
      {renderModal('shift', 'Select Shift', shiftOptions, preference?.shiftId || 0)}
      {renderModal('channel', 'Select Channel', channelOptions, form.leadJourney.channelId)}
      {renderModal('source', 'Select Source', sourceOptions, form.leadJourney.sourceIds?.[0] || 0)}
      {renderModal('status', 'Select Status', statusOptions, form.leadJourney.leadStatusMasterId)}
      {renderModal('subStatus', 'Select Sub Status', subStatusOptions, form.leadJourney.subStatusId)}
      {renderModal('owner', 'Select Lead Owner', ownerOptions, form.leadJourney.leadOwnerId)}
      {renderModal('enquiry', 'Select Enquired For', enquiryOptions, form.leadJourney.enquiredForId)}
    </View>
  );
}

/* =========================================================
   FIELD — with error support
========================================================= */

interface FieldProps {
  label: string;
  required?: boolean;
  value: string;
  onChangeText: (value: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  keyboardType?:
    | 'default'
    | 'email-address'
    | 'phone-pad'
    | 'numeric'
    | 'decimal-pad';
  multiline?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  error?: string | null;
  onLayoutY?: (y: number) => void;
}

function Field({
  label,
  required = false,
  value,
  onChangeText,
  onBlur,
  placeholder,
  keyboardType = 'default',
  multiline = false,
  autoCapitalize = 'sentences',
  error,
  onLayoutY,
}: FieldProps) {
  const hasError = Boolean(error);

  return (
    <View
      style={styles.fieldContainer}
      onLayout={(event) => onLayoutY?.(event.nativeEvent.layout.y)}
    >
      <Text style={styles.label}>
        {label}
        {required && <Text style={styles.required}> *</Text>}
      </Text>

      <TextInput
        value={value}
        onChangeText={onChangeText}
        onBlur={onBlur}
        placeholder={placeholder}
        placeholderTextColor="#A0A9AE"
        keyboardType={keyboardType}
        multiline={multiline}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        style={[
          styles.input,
          hasError && styles.inputError,
          multiline && styles.multiline,
        ]}
      />

      {hasError && (
        <Text style={styles.errorText}>{error}</Text>
      )}
    </View>
  );
}

/* =========================================================
   STYLES
========================================================= */

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 35,
  },

  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#172126',
    marginTop: 14,
    marginBottom: 13,
    paddingLeft: 11,
    borderLeftWidth: 3,
    borderLeftColor: '#596AF0',
  },

  fieldContainer: {
    marginBottom: 14,
  },

  label: {
    fontSize: 11,
    fontWeight: '700',
    color: '#4F5A60',
    marginBottom: 6,
  },

  required: {
    color: '#E05252',
  },

  input: {
    minHeight: 46,
    backgroundColor: '#F8FAFB',
    borderWidth: 1,
    borderColor: '#E3E8EA',
    borderRadius: 12,
    paddingHorizontal: 12,
    color: '#172126',
    fontSize: 13,
  },

  inputError: {
    borderColor: '#E05252',
    backgroundColor: '#FFF7F7',
  },

  errorText: {
    marginTop: 5,
    fontSize: 10.5,
    color: '#E05252',
    fontWeight: '600',
  },

  multiline: {
    minHeight: 100,
    paddingTop: 12,
    paddingBottom: 12,
    textAlignVertical: 'top',
  },
});