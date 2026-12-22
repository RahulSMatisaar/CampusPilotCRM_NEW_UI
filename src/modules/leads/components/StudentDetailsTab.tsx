
import React, { useState, useEffect, useRef } from 'react';
import { Keyboard, Platform, View, StyleSheet, Text, TextInput, type TextInputProps } from 'react-native';

import LeadDropdown from './LeadDropdown';
import SelectionModal, { SelectionOption } from './SelectionModal';

import {
  DropdownResponse,
  getLinkableCampaigns,
  getLookupDropdown,
  getSubStatusesForStatus,
  LinkableCampaignOption,
} from '../../../api/leadApi';

import { LeadFormState } from '../types/leadForm';
import {
  getLeadEmailError,
  isAdmittedLeadStatus,
  normalizeStudentMobileInput,
  validateStudentName,
} from '../utils/leadValidation';
import { getAcademicResetPatchForProgram } from '../utils/academicProgramFields';
import { showToast } from '../../../components/Toast';
import { store } from '../../../store';

interface Props {
  form: LeadFormState;
  dropdowns: DropdownResponse;
  updateForm: (patch: Partial<LeadFormState>) => void;
  updateJourney: (patch: Partial<LeadFormState['leadJourney']>) => void;
  updatePreference: (patch: Partial<LeadFormState['preferences'][0]>) => void;
  updateAcademic?: (patch: Partial<LeadFormState['academic']>) => void;
  allowAdmittedStatus?: boolean;
  showValidationErrors?: boolean;
  onPreferredCourseLayout?: (y: number) => void;
  onSubStatusLayout?: (y: number) => void;
  onStatusLayout?: (y: number) => void;
  onStudentFieldLayout?: (field: string, y: number) => void;
  onInputFocus?: (target: TextInput | null, extraBottom?: number) => void;

  /** Fields locked for this user (see utils/leadEditPermissions). */
  locks?: Record<string, boolean>;
}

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
  if (!provider || !provider.data) return [];
  return toOptions(provider.data);
};

export default function StudentDetailsTab({
  form,
  dropdowns,
  updateForm,
  updateJourney,
  updatePreference,
  updateAcademic,
  allowAdmittedStatus = false,
  showValidationErrors = false,
  onPreferredCourseLayout,
  onSubStatusLayout,
  onStatusLayout,
  onStudentFieldLayout,
  onInputFocus,
  locks = {},
}: Props) {
  const [modal, setModal] = useState<string | null>(null);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const studentNameRef = useRef<TextInput | null>(null);
  const studentMobileRef = useRef<TextInput | null>(null);
  const parentMobileRef = useRef<TextInput | null>(null);
  const emailInputRef = useRef<TextInput | null>(null);

  const markTouched = (key: string) =>
    setTouched((prev) => ({ ...prev, [key]: true }));

  /* ---- Static from GetMultiple ---- */
  const apiGenderOptions = getStaticOptions(dropdowns, 'Gender');
  const genderOptions = apiGenderOptions.length > 0 ? apiGenderOptions : FALLBACK_GENDER_OPTIONS;
  const casteOptions = getStaticOptions(dropdowns, 'Caste');
  const stateOptions = getStaticOptions(dropdowns, 'State');
  const programOptions = getStaticOptions(dropdowns, 'Program');
  const channelOptions = getStaticOptions(dropdowns, 'Channel');
  const allStatusOptions = getStaticOptions(dropdowns, 'LeadStatus');
  const statusOptions = allowAdmittedStatus
    ? allStatusOptions
    : allStatusOptions.filter((st) => !isAdmittedLeadStatus(st.label));
  const ownerOptions = getStaticOptions(dropdowns, 'Users');

  const enquiredForOptions = (() => {
    const exp = getStaticOptions(dropdowns, 'Expertise');
    if (exp.length > 0) return exp;
    return getStaticOptions(dropdowns, 'EnquiryFor');
  })();

  /* ---- Campaigns ---- */
  const [campaignList, setCampaignList] = useState<LinkableCampaignOption[]>([]);
  useEffect(() => {
    let cancel = false;
    getLinkableCampaigns().then((list) => {
      if (!cancel) setCampaignList(list);
    });
    return () => {
      cancel = true;
    };
  }, []);

  // In edit mode, match campaignName to campaignId once linkable campaigns load
  useEffect(() => {
    if (form.campaignId || !form.campaignName || campaignList.length === 0) return;
    const matched = campaignList.find((c) => c.name === form.campaignName);
    if (matched) {
      updateForm({ campaignId: Number(matched.id) });
    }
  }, [form.campaignId, form.campaignName, campaignList]);

  const campaignOptions: SelectionOption[] = [
    { id: 0, label: 'No campaign' },
    ...campaignList.map((c) => ({
      id: c.id,
      label: `${c.name}${c.campaignCode ? ` (${c.campaignCode})` : ''}`,
    })),
  ];

  // Auto-default Lead Owner to signed-in user if unset
  useEffect(() => {
    if (form.leadJourney?.leadOwnerId || ownerOptions.length === 0) return;
    const user = store.getState().auth.user as any;
    if (!user) return;
    const userIds = [user.loginId, user.userId, user.id, user.personId]
      .filter((id) => id !== null && id !== undefined && id !== '')
      .map(String);
    const matched = ownerOptions.find((ow) => userIds.includes(String(ow.id)));
    if (matched) {
      updateJourney({ leadOwnerId: Number(matched.id) });
    }
  }, [form.leadJourney?.leadOwnerId, ownerOptions]);

  /* ---- Cascading Lookups ---- */
  const [districtOptions, setDistrictOptions] = useState<SelectionOption[]>([]);
  const [talukaState, setTalukaState] = useState<{ districtId: number; options: SelectionOption[] }>({
    districtId: 0,
    options: [],
  });
  const [cityOptions, setCityOptions] = useState<SelectionOption[]>([]);
  const [courseOptions, setCourseOptions] = useState<SelectionOption[]>([]);
  const [sourceOptions, setSourceOptions] = useState<SelectionOption[]>([]);
  const [subStatusOptions, setSubStatusOptions] = useState<SelectionOption[]>([]);

  /* State -> District */
  useEffect(() => {
    let cancel = false;

    (async () => {
      if (!form.stateId) {
        if (!cancel) setDistrictOptions([]);
        return;
      }
      const d = await getLookupDropdown('District', form.stateId);

      if (!cancel) setDistrictOptions(toOptions(d));
    })();
    return () => {
      cancel = true;
    };
  }, [form.stateId]);

  /* District -> Taluka (matches web useTalukaCityOptions) */
  useEffect(() => {
    let cancel = false;

    (async () => {
      if (!form.districtId) {
        if (!cancel) setTalukaState({ districtId: 0, options: [] });
        return;
      }
      const t = await getLookupDropdown('Taluka', form.districtId);
      if (!cancel) setTalukaState({ districtId: form.districtId, options: toOptions(t) });
    })();
    return () => {
      cancel = true;
    };
  }, [form.districtId]);

  const talukasLoadedForDistrict =
    form.districtId > 0 && talukaState.districtId === form.districtId;
  const talukaOptions = talukasLoadedForDistrict ? talukaState.options : [];
  const districtHasNoTalukas = talukasLoadedForDistrict && talukaOptions.length === 0;
  const cityLookupType =
    form.talukaId > 0
      ? 'CityByTaluka'
      : districtHasNoTalukas
        ? 'CityByDistrict'
        : null;
  const cityParentId =
    form.talukaId > 0 ? form.talukaId : districtHasNoTalukas ? form.districtId : 0;
  const cityEnabled = cityLookupType !== null && cityParentId > 0;

  let cityPlaceholder = 'Select District first';
  if (cityEnabled) cityPlaceholder = 'Select City';
  else if (form.districtId > 0) cityPlaceholder = 'Select Taluka first';

  /* Taluka or District (when no talukas) -> City */
  useEffect(() => {
    let cancel = false;
    (async () => {
      if (!cityLookupType || !cityParentId) {
        if (!cancel) setCityOptions([]);
        return;
      }
      const c = await getLookupDropdown(cityLookupType, cityParentId);
      if (!cancel) setCityOptions(toOptions(c));
    })();
    return () => {
      cancel = true;
    };
  }, [cityLookupType, cityParentId]);

  /* Program -> Course */
  const programId = form.preferences?.[0]?.programIds?.[0] ?? 0;

  useEffect(() => {
    let cancel = false;

    (async () => {
      if (!programId) {
        if (!cancel) setCourseOptions([]);
        return;
      }
      const c = await getLookupDropdown('Course', programId);

      if (!cancel) setCourseOptions(toOptions(c));
    })();
    return () => {
      cancel = true;
    };
  }, [programId]);

  /* Channel -> Source (matches web: empty when no channel chosen) */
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

  /* Status -> SubStatus */

  const statusId = form.leadJourney?.leadStatusMasterId ?? 0;

  useEffect(() => {
    let cancel = false;

    (async () => {
      if (!statusId) {
        if (!cancel) setSubStatusOptions([]);
        return;
      }
      const ss = await getSubStatusesForStatus(statusId);

      if (!cancel) setSubStatusOptions(toOptions(ss));
    })();
    return () => {
      cancel = true;
    };
  }, [statusId]);

  /* ---- Validation ---- */

  /* ---- Inline Validation matching Web StudentDetailsTab.jsx ---- */
  const nameVal = (form.studentName || '').trim();
  const studentNameError =
    nameVal.length > 0
      ? validateStudentName(nameVal)
      : showValidationErrors
        ? 'Student Name is required.'
        : null;

  const mobileVal = (form.studentMobile || '').trim();
  let studentMobileError: string | null = null;
  if (mobileVal.length > 0) {
    if (!/^[6-9]/.test(mobileVal)) {
      studentMobileError = 'Mobile number must start with 6, 7, 8, or 9';
    } else if (mobileVal.length < 10 && (touched.studentMobile || showValidationErrors)) {
      studentMobileError = 'Mobile number must be 10 digits';
    }
  } else if (showValidationErrors) {
    studentMobileError = 'Student Mobile Number is required.';
  }

  const parentVal = (form.parentMobile || '').trim();
  let parentMobileError: string | null = null;
  if (parentVal.length > 0) {
    if (!/^[6-9]/.test(parentVal)) {
      parentMobileError = 'Mobile number must start with 6, 7, 8, or 9';
    } else if (parentVal.length < 10 && (touched.parentMobile || showValidationErrors)) {
      parentMobileError = 'Mobile number must be 10 digits';
    } else if (parentVal.length === 10 && mobileVal.length === 10 && parentVal === mobileVal) {
      parentMobileError = 'Parent mobile number should be different from student mobile number';
    }
  }

  const emailVal = (form.email || '').trim();
  const emailError =
    emailVal.length > 0 && getLeadEmailError(emailVal)
      ? 'Please enter a valid email address (e.g., user@domain.com)'
      : null;

  const preference = form.preferences?.[0];

  const selectedName = (
    options: SelectionOption[],
    id?: number | string | null,
    fallback?: string,
  ): string => {
    if (id === undefined || id === null || id === '' || Number(id) === 0) return '';
    return options.find((item) => String(item.id) === String(id))?.label || fallback || '';
  };

  /* ---- Selection handling ---- */

  const selectOption = (option: SelectionOption) => {
    switch (modal) {
      case 'gender':
        updateForm({ gender: Number(option.id) });
        break;
      case 'state':
        updateForm({ stateId: Number(option.id), districtId: 0, talukaId: 0, cityId: 0 });
        break;
      case 'district':
        updateForm({ districtId: Number(option.id), talukaId: 0, cityId: 0 });
        break;
      case 'taluka':
        updateForm({ talukaId: Number(option.id), cityId: 0 });
        break;
      case 'city':
        updateForm({ cityId: Number(option.id) });
        break;
      case 'caste':
        updateForm({ casteId: Number(option.id) });
        break;
      case 'program': {
        if (locks.program) break;

        const id = Number(option.id);

        if (Number.isFinite(id) && id > 0) {
          const newProgramName = option.label || '';
          updateForm({ programName: newProgramName });
          updatePreference({ programIds: [id], courseId: 0 });
          const resetPatch = getAcademicResetPatchForProgram(newProgramName);
          if (Object.keys(resetPatch).length > 0) {
            updateAcademic?.(resetPatch);
          }
        }
        break;
      }

      case 'course': {
        if (locks.course) break;

        const id = Number(option.id);

        if (Number.isFinite(id) && id > 0) {
          updatePreference({ courseId: id });
        }
        break;
      }
      case 'channel':
        updateJourney({ channelId: Number(option.id), sourceIds: [] });
        break;
      case 'source':
        updateJourney({ sourceIds: [Number(option.id)] });
        break;
      case 'status': {

        const newStatusId = Number(option.id);
        if (newStatusId !== Number(form.leadJourney.leadStatusMasterId || 0)) {
          updateJourney({ leadStatusMasterId: newStatusId, subStatusId: 0 });
        }
        break;
      }
      case 'subStatus':
        updateJourney({ subStatusId: Number(option.id) });
        break;
      case 'owner':
        updateJourney({ leadOwnerId: Number(option.id) });
        break;
      case 'enquiredFor':
        updateJourney({ enquiredForId: Number(option.id) });
        break;
      case 'campaign': {
        const cid = Number(option.id);
        const matched = campaignList.find((c) => Number(c.id) === cid);
        updateForm({
          campaignId: cid,
          campaignName: matched ? matched.name : '',
        });
        break;
      }
      default:
        break;
    }

    setModal(null);
  };

  const clearModalOption = (modalKey: string | null) => {
    switch (modalKey) {
      case 'gender':
        updateForm({ gender: 0 });
        break;
      case 'state':
        updateForm({ stateId: 0, districtId: 0, talukaId: 0, cityId: 0 });
        break;
      case 'district':
        updateForm({ districtId: 0, talukaId: 0, cityId: 0 });
        break;
      case 'taluka':
        updateForm({ talukaId: 0, cityId: 0 });
        break;
      case 'city':
        updateForm({ cityId: 0 });
        break;
      case 'caste':
        updateForm({ casteId: 0 });
        break;
      case 'course':
        updatePreference({ courseId: 0 });
        break;
      case 'channel':
        updateJourney({ channelId: 0, sourceIds: [] });
        break;
      case 'source':
        updateJourney({ sourceIds: [] });
        break;
      case 'status':
        updateJourney({ leadStatusMasterId: 0, subStatusId: 0 });
        break;
      case 'subStatus':
        updateJourney({ subStatusId: 0 });
        break;
      case 'owner':
        updateJourney({ leadOwnerId: 0 });
        break;
      case 'enquiredFor':
        updateJourney({ enquiredForId: 0 });
        break;
      case 'campaign':
        updateForm({ campaignId: 0, campaignName: '' });
        break;
      default:
        break;
    }
  };

  const renderModal = (
    modalKey: string,
    title: string,
    options: SelectionOption[],
    selectedId?: number | string | null,
    searchable = false,
    allowClear = true,
  ) => (
    <SelectionModal
      visible={modal === modalKey}
      title={title}
      options={options}
      selectedId={selectedId}
      searchable={searchable}
      allowClear={allowClear}
      onClear={() => clearModalOption(modalKey)}
      onClose={() => setModal(null)}
      onSelect={selectOption}
    />
  );

  return (
    <View style={styles.container}>
      <Text
        style={styles.sectionTitle}
        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
      >
        Student Basic Details
      </Text>

      <Field
        label="Lead ID"
        disabled
        value={form.leadCode || 'Generated on save'}
        onChangeText={() => {}}
        autoCapitalize="none"
      />
      <Field
        label="Student Name"
        inputRef={studentNameRef}
        disabled={Boolean(locks.studentName)}
        required
        value={form.studentName}
        onChangeText={(v) => updateForm({ studentName: v })}
        onFocus={
          Platform.OS === 'ios'
            ? () => onInputFocus?.(studentNameRef.current, 24)
            : undefined
        }
        onBlur={() => markTouched('studentName')}
        onLayoutY={(y) => onStudentFieldLayout?.('studentName', y)}
        placeholder="Enter student name"
        textContentType={Platform.OS === 'ios' ? 'name' : undefined}
        autoCapitalize={Platform.OS === 'ios' ? 'words' : 'sentences'}
        returnKeyType={
          !locks.studentMobile || !locks.parentMobile || !locks.email
            ? 'next'
            : 'done'
        }
        blurOnSubmit={
          Platform.OS === 'ios'
            ? !locks.studentMobile || !locks.parentMobile || !locks.email
              ? false
              : true
            : false
        }
        onSubmitEditing={() => {
          if (!locks.studentMobile) studentMobileRef.current?.focus();
          else if (!locks.parentMobile) parentMobileRef.current?.focus();
          else if (!locks.email) emailInputRef.current?.focus();
          else Keyboard.dismiss();
        }}
        error={studentNameError}
      />
      <Field
        label="Student Mobile"
        inputRef={studentMobileRef}
        disabled={Boolean(locks.studentMobile)}
        required
        value={form.studentMobile}
        onChangeText={(v) => updateForm({ studentMobile: normalizeStudentMobileInput(v) })}
        onFocus={
          Platform.OS === 'ios'
            ? () => onInputFocus?.(studentMobileRef.current, 24)
            : undefined
        }
        onBlur={() => markTouched('studentMobile')}
        onLayoutY={(y) => onStudentFieldLayout?.('studentMobile', y)}
        placeholder="Enter 10-digit mobile number"
        keyboardType="phone-pad"
        textContentType={Platform.OS === 'ios' ? 'telephoneNumber' : undefined}
        maxLength={10}
        returnKeyType={!locks.parentMobile || !locks.email ? 'next' : 'done'}
        blurOnSubmit={
          Platform.OS === 'ios'
            ? !locks.parentMobile || !locks.email
              ? false
              : true
            : false
        }
        onSubmitEditing={() => {
          if (!locks.parentMobile) parentMobileRef.current?.focus();
          else if (!locks.email) emailInputRef.current?.focus();
          else Keyboard.dismiss();
        }}
        error={studentMobileError}
      />
      <Field
        label="Parent's Mobile"
        inputRef={parentMobileRef}
        disabled={Boolean(locks.parentMobile)}
        value={form.parentMobile}
        onChangeText={(v) => updateForm({ parentMobile: normalizeStudentMobileInput(v) })}
        onFocus={
          Platform.OS === 'ios'
            ? () => onInputFocus?.(parentMobileRef.current, 24)
            : undefined
        }
        onBlur={() => markTouched('parentMobile')}
        onLayoutY={(y) => onStudentFieldLayout?.('parentMobile', y)}
        placeholder="Enter 10-digit parent's mobile number"
        keyboardType="phone-pad"
        textContentType={Platform.OS === 'ios' ? 'telephoneNumber' : undefined}
        maxLength={10}
        returnKeyType={!locks.email ? 'next' : 'done'}
        blurOnSubmit={Platform.OS === 'ios' ? (!locks.email ? false : true) : false}
        onSubmitEditing={() => {
          if (!locks.email) emailInputRef.current?.focus();
          else Keyboard.dismiss();
        }}
        error={parentMobileError}
      />
      <LeadDropdown
        label="Gender"
        disabled={Boolean(locks.gender)}
        value={selectedName(genderOptions, form.gender)}
        onPress={() => setModal('gender')}
      />
      <Field
        label="Email Address"
        inputRef={emailInputRef}
        disabled={Boolean(locks.email)}
        value={form.email}
        onChangeText={(v) => updateForm({ email: v })}
        onFocus={
          Platform.OS === 'ios'
            ? () => onInputFocus?.(emailInputRef.current, 24)
            : undefined
        }
        onBlur={() => markTouched('email')}
        onLayoutY={(y) => onStudentFieldLayout?.('email', y)}
        placeholder="example@domain.com"
        keyboardType="email-address"
        textContentType={Platform.OS === 'ios' ? 'emailAddress' : undefined}
        autoCapitalize="none"
        returnKeyType="done"
        onSubmitEditing={() => Keyboard.dismiss()}
        error={emailError}
      />
      <LeadDropdown
        label="Caste Category"
        disabled={Boolean(locks.casteId)}
        value={selectedName(casteOptions, form.casteId, form.fallbackNames?.caste)}
        onPress={() => setModal('caste')}
      />

      <Text
        style={styles.sectionTitle}
        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
      >
        Location
      </Text>
      <LeadDropdown
        label="State"
        disabled={Boolean(locks.stateId)}
        value={selectedName(stateOptions, form.stateId, form.fallbackNames?.state)}
        onPress={() => setModal('state')}
      />
      <LeadDropdown
        label="District"
        disabled={Boolean(locks.districtId)}
        value={selectedName(districtOptions, form.districtId, form.fallbackNames?.district)}
        onPress={() => {
          if (!form.stateId) {
            showToast('Please select a State first.');
            return;
          }
          setModal('district');
        }}
      />
      <LeadDropdown
        label="Taluka"
        disabled={Boolean(locks.talukaId)}
        value={selectedName(talukaOptions, form.talukaId, form.fallbackNames?.taluka)}
        onPress={() => {
          if (!form.districtId) {
            showToast('Please select a District first.');
            return;
          }
          setModal('taluka');
        }}
      />
      <LeadDropdown
        label="City"
        value={selectedName(cityOptions, form.cityId, form.fallbackNames?.city) || ''}
        placeholder={cityPlaceholder}
        disabled={Boolean(locks.cityId) || !cityEnabled}
        onPress={() => {
          if (!cityEnabled) {
            showToast(cityPlaceholder);
            return;
          }
          setModal('city');
        }}
      />

      <View onLayout={(event) => onPreferredCourseLayout?.(event.nativeEvent.layout.y)}>
        <Text
          style={styles.sectionTitle}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
        >
          Program & Course Details
        </Text>
        <LeadDropdown
          label="Program"
          required
          disabled={Boolean(locks.program)}
          value={selectedName(programOptions, preference?.programIds?.[0], form.fallbackNames?.program)}
          onPress={() => setModal('program')}
          error={showValidationErrors && !preference?.programIds?.[0] ? 'Program is required.' : null}
        />
        <LeadDropdown
          label="Course"
          disabled={Boolean(locks.course)}
          value={selectedName(courseOptions, preference?.courseId, form.fallbackNames?.course)}
          onPress={() => {
            if (!programId) {
              showToast('Please select a Program first.');
              return;
            }
            setModal('course');
          }}
        />
      </View>

      <Text
        style={styles.sectionTitle}
        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
      >
        Lead Journey Details
      </Text>
      <LeadDropdown
        label="Channel"
        disabled={Boolean(locks.channelId)}
        value={selectedName(channelOptions, form.leadJourney.channelId, form.fallbackNames?.channel)}
        onPress={() => setModal('channel')}
      />
      <LeadDropdown
        label="Source"
        value={selectedName(sourceOptions, form.leadJourney.sourceIds?.[0], form.fallbackNames?.source)}
        disabled={Boolean(locks.sourceIds) || !channelId}
        placeholder={!channelId ? 'Select Channel first' : 'Select Source'}
        onPress={() => {
          if (!channelId) {
            showToast('Please select a Channel first.');
            return;
          }
          setModal('source');
        }}
      />

      <View onLayout={(event) => onStatusLayout?.(event.nativeEvent.layout.y)}>
        <LeadDropdown
          label="Status"
          value={selectedName(statusOptions, form.leadJourney.leadStatusMasterId, form.fallbackNames?.status)}
          onPress={() => setModal('status')}
        />
      </View>

      <View onLayout={(event) => onSubStatusLayout?.(event.nativeEvent.layout.y)}>
        <LeadDropdown
          label="Sub-status"
          value={selectedName(subStatusOptions, form.leadJourney.subStatusId, form.fallbackNames?.subStatus)}
          disabled={!statusId}
          placeholder={!statusId ? 'Select Status first' : 'Select Sub-status'}
          onPress={() => {
            if (!statusId) {
              showToast('Please select a Status first.');
              return;
            }
            setModal('subStatus');
          }}
        />
      </View>

      <LeadDropdown
        label="Lead Owner"
        value={selectedName(ownerOptions, form.leadJourney.leadOwnerId, form.fallbackNames?.owner)}
        onPress={() => setModal('owner')}
      />
      <LeadDropdown
        label="Enquired For"
        value={selectedName(enquiredForOptions, form.leadJourney.enquiredForId, form.fallbackNames?.enquiredFor)}
        onPress={() => setModal('enquiredFor')}
      />
      <LeadDropdown
        label="Campaign"
        value={
          form.campaignLocked
            ? form.campaignName || 'Linked Campaign'
            : form.campaignId
              ? selectedName(campaignOptions, form.campaignId)
              : 'No campaign'
        }
        disabled={Boolean(form.campaignLocked)}
        onPress={() => {
          if (form.campaignLocked) {
            showToast('A lead keeps the campaign it came from.');
            return;
          }
          setModal('campaign');
        }}
      />

      {renderModal('gender', 'Select Gender', genderOptions, form.gender)}
      {renderModal('state', 'Select State', stateOptions, form.stateId, true)}
      {renderModal('district', 'Select District', districtOptions, form.districtId, true)}
      {renderModal('taluka', 'Select Taluka', talukaOptions, form.talukaId, true)}
      {renderModal('city', 'Select City', cityOptions, form.cityId, true)}
      {renderModal('caste', 'Select Caste Category', casteOptions, form.casteId)}
      {renderModal('program', 'Select Program', programOptions, preference?.programIds?.[0] || 0, false, false)}
      {renderModal('course', 'Select Course', courseOptions, preference?.courseId || 0, true)}
      {renderModal('channel', 'Select Channel', channelOptions, form.leadJourney.channelId)}
      {renderModal('source', 'Select Source', sourceOptions, form.leadJourney.sourceIds?.[0] || 0)}
      {renderModal('status', 'Select Status', statusOptions, form.leadJourney.leadStatusMasterId)}
      {renderModal('subStatus', 'Select Sub-status', subStatusOptions, form.leadJourney.subStatusId)}
      {renderModal('owner', 'Select Lead Owner', ownerOptions, form.leadJourney.leadOwnerId, true)}
      {renderModal('enquiredFor', 'Select Enquired For', enquiredForOptions, form.leadJourney.enquiredForId)}
      {renderModal('campaign', 'Select Campaign', campaignOptions, form.campaignId || 0, true)}
    </View>
  );
}

interface FieldProps {
  label: string;
  required?: boolean;
  value: string;
  onChangeText: (value: string) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  placeholder?: string;
  keyboardType?: 'default' | 'email-address' | 'phone-pad' | 'numeric' | 'decimal-pad';
  textContentType?: TextInputProps['textContentType'];
  multiline?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  maxLength?: number;
  error?: string | null;
  onLayoutY?: (y: number) => void;
  disabled?: boolean;
  inputRef?: React.RefObject<TextInput | null>;
  returnKeyType?: TextInputProps['returnKeyType'];
  blurOnSubmit?: boolean;
  onSubmitEditing?: () => void;
}

function Field({
  label,
  required = false,
  value,
  onChangeText,
  onFocus,
  onBlur,
  placeholder,
  keyboardType = 'default',
  textContentType,
  multiline = false,
  autoCapitalize = 'sentences',
  maxLength,
  error,
  onLayoutY,
  disabled = false,
  inputRef,
  returnKeyType,
  blurOnSubmit,
  onSubmitEditing,
}: FieldProps) {
  const hasError = Boolean(error);

  return (
    <View style={styles.fieldContainer} onLayout={(event) => onLayoutY?.(event.nativeEvent.layout.y)}>
      <Text
        style={styles.label}
        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
      >
        {label}
        {required && <Text style={styles.required}> *</Text>}
      </Text>
      <TextInput
        ref={Platform.OS === 'ios' ? inputRef : undefined}
        value={value}
        onChangeText={onChangeText}
        onFocus={Platform.OS === 'ios' ? onFocus : undefined}
        onBlur={onBlur}
        placeholder={placeholder}
        placeholderTextColor="#A0A9AE"
        keyboardType={keyboardType}
        textContentType={textContentType}
        multiline={multiline}
        autoCapitalize={autoCapitalize}
        maxLength={maxLength}
        autoCorrect={false}
        spellCheck={Platform.OS === 'ios' ? false : undefined}
        clearButtonMode={
          Platform.OS === 'ios' && !multiline && !disabled ? 'while-editing' : undefined
        }
        returnKeyType={Platform.OS === 'ios' && !multiline ? returnKeyType : undefined}
        blurOnSubmit={Platform.OS === 'ios' && !multiline ? blurOnSubmit : undefined}
        onSubmitEditing={Platform.OS === 'ios' && !multiline ? onSubmitEditing : undefined}
        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
        editable={!disabled}
        style={[styles.input, hasError && styles.inputError, multiline && styles.multiline, disabled && styles.inputDisabled]}
      />
      {hasError && (
        <Text
          style={styles.errorText}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
        >
          {error}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 35 },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#172126',
    marginTop: 14,
    marginBottom: 13,
    paddingLeft: 11,
    borderLeftWidth: 3,
    borderLeftColor: '#596AF0',
  },
  fieldContainer: { marginBottom: 14 },
  label: { fontSize: 11, fontWeight: '700', color: '#4F5A60', marginBottom: 6 },
  required: { color: '#E05252' },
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
  inputDisabled: { backgroundColor: '#F1F4F5', color: '#7A858B' },
  inputError: { borderColor: '#E05252', backgroundColor: '#FFF7F7' },
  errorText: { marginTop: 5, fontSize: 10.5, color: '#E05252', fontWeight: '600' },
  multiline: { minHeight: 100, paddingTop: 12, paddingBottom: 12, textAlignVertical: 'top' },
});
