import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Text, TextInput } from 'react-native';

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
import { getLeadEmailError, getParentMobileError, getStudentMobileError, normalizeStudentMobileInput } from '../utils/leadValidation';
import { showToast } from '../../../components/Toast';

interface Props {
  form: LeadFormState;
  dropdowns: DropdownResponse;
  updateForm: (patch: Partial<LeadFormState>) => void;
  updateJourney: (patch: Partial<LeadFormState['leadJourney']>) => void;
  updatePreference: (patch: Partial<LeadFormState['preferences'][0]>) => void;
  showValidationErrors?: boolean;
  onPreferredCourseLayout?: (y: number) => void;
  onSubStatusLayout?: (y: number) => void;
  onStatusLayout?: (y: number) => void;
  onStudentFieldLayout?: (field: string, y: number) => void;
}

const FALLBACK_GENDER_OPTIONS: SelectionOption[] = [
  { id: 22, label: 'Male' },
  { id: 23, label: 'Female' },
  { id: 24, label: 'Other' },
];

const toOptions = (list: any[]): SelectionOption[] =>
  (list || []).map((item) => ({ id: item.id, label: item.name }));

const getStaticOptions = (dropdowns: DropdownResponse, key: string): SelectionOption[] => {
  const provider = dropdowns?.[key];
  if (!provider || !provider.data) return [];
  return toOptions(provider.data);
};

const NAME_REGEX = /^[a-zA-Z\s.'-]+$/;

const getStudentNameError = (v: string): string | null => {
  const t = (v || '').trim();
  if (!t) return 'Student name is required.';
  if (!NAME_REGEX.test(t)) return "Name can only contain letters, spaces, . ' -";
  return null;
};


const getEmailError = (v: string): string | null => {
  const t = (v || '').trim();
  if (!t) return null;
  return getLeadEmailError(t);
};

export default function StudentDetailsTab({
  form, dropdowns, updateForm, updateJourney, updatePreference, showValidationErrors = false,
  onPreferredCourseLayout, onSubStatusLayout, onStatusLayout, onStudentFieldLayout,
}: Props) {
  const [modal, setModal] = useState<string | null>(null);

  const apiGenderOptions = getStaticOptions(dropdowns, 'Gender');
  const genderOptions = apiGenderOptions.length > 0 ? apiGenderOptions : FALLBACK_GENDER_OPTIONS;

  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const markTouched = (key: string) => setTouched((prev) => ({ ...prev, [key]: true }));

  /* ---- Static from GetMultiple ---- */
  const casteOptions = getStaticOptions(dropdowns, 'Caste');
  const stateOptions = getStaticOptions(dropdowns, 'State');
  const programOptions = getStaticOptions(dropdowns, 'Program');
  const channelOptions = getStaticOptions(dropdowns, 'Channel');
  const statusOptions = getStaticOptions(dropdowns, 'LeadStatus');
  const ownerOptions = getStaticOptions(dropdowns, 'Users');

  /* ---- Cascading ---- */
  const [districtOptions, setDistrictOptions] = useState<SelectionOption[]>([]);
  const [talukaOptions, setTalukaOptions] = useState<SelectionOption[]>([]);
  const [courseOptions, setCourseOptions] = useState<SelectionOption[]>([]);
  const [sourceOptions, setSourceOptions] = useState<SelectionOption[]>([]);
  const [allSourceOptions, setAllSourceOptions] = useState<SelectionOption[]>([]);
  const [sourceDataOptions, setSourceDataOptions] = useState<SelectionOption[]>([]);
  const [subStatusOptions, setSubStatusOptions] = useState<SelectionOption[]>([]);

  /* State -> District */
  useEffect(() => {
    let cancel = false;
    (async () => {
      if (!form.stateId) { if (!cancel) setDistrictOptions([]); return; }
      const d = await getLookupDropdown('District', form.stateId);
      if (!cancel) setDistrictOptions(toOptions(d));
    })();
    return () => { cancel = true; };
  }, [form.stateId]);

  /* District -> Taluka */
  useEffect(() => {
    let cancel = false;
    (async () => {
      if (!form.districtId) { if (!cancel) setTalukaOptions([]); return; }
      const t = await getLookupDropdown('Taluka', form.districtId);
      if (!cancel) setTalukaOptions(toOptions(t));
    })();
    return () => { cancel = true; };
  }, [form.districtId]);

  /* Program -> Course */
  const programId = form.preferences?.[0]?.programIds?.[0] ?? 0;
  useEffect(() => {
    let cancel = false;
    (async () => {
      if (!programId) { if (!cancel) setCourseOptions([]); return; }
      const c = await getLookupDropdown('Course', programId);
      if (!cancel) setCourseOptions(toOptions(c));
    })();
    return () => { cancel = true; };
  }, [programId]);

  /* Load master / all sources across channels */
  useEffect(() => {
    let cancel = false;
    const channels = dropdowns?.Channel?.data ?? [];
    const staticSources = toOptions(dropdowns?.Source?.data ?? []);

    if (channels.length > 0) {
      Promise.all(
        channels.map((ch) => getLookupDropdown('Source', ch.id).catch(() => []))
      ).then((lists) => {
        if (cancel) return;
        const seen = new Set<string>();
        const merged: SelectionOption[] = [];
        staticSources.forEach((s) => {
          const key = String(s.id);
          if (!seen.has(key)) {
            seen.add(key);
            merged.push(s);
          }
        });
        lists.forEach((list) => {
          list.forEach((item) => {
            const key = String(item.id);
            if (!seen.has(key)) {
              seen.add(key);
              merged.push({ id: item.id, label: item.name });
            }
          });
        });
        setAllSourceOptions(merged);
        if (!form.leadJourney?.channelId) {
          setSourceOptions(merged);
        }
      });
    } else if (staticSources.length > 0) {
      setAllSourceOptions(staticSources);
      if (!form.leadJourney?.channelId) {
        setSourceOptions(staticSources);
      }
    }
    return () => { cancel = true; };
  }, [dropdowns?.Channel?.data, dropdowns?.Source?.data]);

  /* Channel -> Source */
  const channelId = form.leadJourney?.channelId ?? 0;
  useEffect(() => {
    let cancel = false;
    (async () => {
      if (!channelId) {
        if (!cancel) setSourceOptions(allSourceOptions);
        return;
      }
      const s = await getLookupDropdown('Source', channelId);
      if (!cancel) {
        const channelSources = toOptions(s);
        setSourceOptions(channelSources.length > 0 ? channelSources : allSourceOptions);
      }
    })();
    return () => { cancel = true; };
  }, [channelId, allSourceOptions]);

  /* Source -> Source Data */
  const sourceId = form.leadJourney?.sourceIds?.[0] ?? 0;
  useEffect(() => {
    let cancel = false;
    const masterSourceData = toOptions(dropdowns?.SourceData?.data ?? dropdowns?.UniqueSource?.data ?? []);
    (async () => {
      if (sourceId) {
        try {
          const [bySourceData, byUniqueSource] = await Promise.all([
            getLookupDropdown('SourceData', sourceId).catch(() => []),
            getLookupDropdown('UniqueSource', sourceId).catch(() => []),
          ]);
          if (cancel) return;
          const lookupResults = toOptions([...bySourceData, ...byUniqueSource]);
          if (lookupResults.length > 0) {
            setSourceDataOptions(lookupResults);
            return;
          }
        } catch {
          // fallback to master
        }
      }
      if (!cancel) {
        setSourceDataOptions(masterSourceData);
      }
    })();
    return () => { cancel = true; };
  }, [sourceId, dropdowns?.SourceData?.data, dropdowns?.UniqueSource?.data]);

  /* Status -> SubStatus */
  const statusId = form.leadJourney?.leadStatusMasterId ?? 0;
  useEffect(() => {
    let cancel = false;
    (async () => {
      if (!statusId) { if (!cancel) setSubStatusOptions([]); return; }
      const ss = await getSubStatusesForStatus(statusId);
      if (!cancel) setSubStatusOptions(toOptions(ss));
    })();
    return () => { cancel = true; };
  }, [statusId]);

  const studentNameError = getStudentNameError(form.studentName);
  const studentMobileError = getStudentMobileError(form.studentMobile);
  const emailError = getEmailError(form.email);
  const parentMobileError = getParentMobileError(form.parentMobile);

  const showStudentNameError = touched.studentName || showValidationErrors ? studentNameError : null;
  const showStudentMobileError = touched.studentMobile || showValidationErrors ? studentMobileError : null;
  const showEmailError = touched.email || showValidationErrors ? emailError : null;
  const showParentMobileError = touched.parentMobile || showValidationErrors ? parentMobileError : null;

  const preference = form.preferences?.[0];

  const selectedName = (options: SelectionOption[], id?: number | string | null): string => {
    if (id === undefined || id === null || id === '' || Number(id) === 0) return '';
    return options.find((item) => String(item.id) === String(id))?.label || '';
  };

  const selectOption = (option: SelectionOption) => {
    switch (modal) {
      case 'gender': updateForm({ gender: Number(option.id) }); break;
      case 'state': updateForm({ stateId: Number(option.id), districtId: 0, talukaId: 0 }); break;
      case 'district': updateForm({ districtId: Number(option.id), talukaId: 0 }); break;
      case 'taluka': updateForm({ talukaId: Number(option.id) }); break;
      case 'caste': updateForm({ casteId: Number(option.id) }); break;
      case 'program': {
        const id = Number(option.id);
        if (Number.isFinite(id) && id > 0) {
          updatePreference({ programIds: [id], courseId: 0 }); // Reset course when program changes
        }
        break;
      }
      case 'course': {
        const id = Number(option.id);
        if (Number.isFinite(id) && id > 0) updatePreference({ courseId: id });
        break;
      }
      case 'channel': updateJourney({ channelId: Number(option.id), sourceIds: [] }); break;
      case 'source': updateJourney({ sourceIds: [Number(option.id)] }); break;
      case 'sourceData': updateJourney({ uniqueSourceId: Number(option.id) }); break;
      case 'status': {
        const newStatusId = Number(option.id);
        if (newStatusId !== Number(form.leadJourney.leadStatusMasterId || 0)) {
          updateJourney({ leadStatusMasterId: newStatusId, subStatusId: 0 }); // Reset substatus
        }
        break;
      }
      case 'subStatus': updateJourney({ subStatusId: Number(option.id) }); break;
      case 'owner': updateJourney({ leadOwnerId: Number(option.id) }); break;
      default: break;
    }
    setModal(null);
  };

  const renderModal = (modalKey: string, title: string, options: SelectionOption[], selectedId?: number | string | null) => (
    <SelectionModal visible={modal === modalKey} title={title} options={options} selectedId={selectedId} onClose={() => setModal(null)} onSelect={selectOption} />
  );

  return (
    <View style={styles.container}>
      <Text style={styles.sectionTitle}>Student Information</Text>

      <Field label="Student Name" required value={form.studentName} onChangeText={(v) => updateForm({ studentName: v.replace(/[0-9]/g, '') })} onBlur={() => markTouched('studentName')} onLayoutY={(y) => onStudentFieldLayout?.('studentName', y)} placeholder="Enter student name" error={showStudentNameError} />
      <Field label="Student Mobile" required value={form.studentMobile} onChangeText={(v) => updateForm({ studentMobile: normalizeStudentMobileInput(v) })} onBlur={() => markTouched('studentMobile')} onLayoutY={(y) => onStudentFieldLayout?.('studentMobile', y)} placeholder="Enter student mobile" keyboardType="phone-pad" maxLength={10} error={showStudentMobileError} />
      <Field label="Parent Mobile" value={form.parentMobile} onChangeText={(v) => updateForm({ parentMobile: normalizeStudentMobileInput(v) })} onBlur={() => markTouched('parentMobile')} onLayoutY={(y) => onStudentFieldLayout?.('parentMobile', y)} placeholder="Enter parent mobile" keyboardType="phone-pad" maxLength={10} error={showParentMobileError} />
      <Field label="Email" value={form.email} onChangeText={(v) => updateForm({ email: v.replace(/[A-Z]/g, '') })} onBlur={() => markTouched('email')} onLayoutY={(y) => onStudentFieldLayout?.('email', y)} placeholder="Enter email" keyboardType="email-address" autoCapitalize="none" error={showEmailError} />

      <LeadDropdown label="Gender" value={selectedName(genderOptions, form.gender)} onPress={() => setModal('gender')} />
      <LeadDropdown label="Caste" value={selectedName(casteOptions, form.casteId)} onPress={() => setModal('caste')} />

      <Text style={styles.sectionTitle}>Location</Text>
      <LeadDropdown label="State" value={selectedName(stateOptions, form.stateId)} onPress={() => setModal('state')} />
      <LeadDropdown label="District" value={selectedName(districtOptions, form.districtId)} onPress={() => setModal('district')} />
      <LeadDropdown label="Taluka" value={selectedName(talukaOptions, form.talukaId)} onPress={() => setModal('taluka')} />

      <View onLayout={(event) => onPreferredCourseLayout?.(event.nativeEvent.layout.y)}>
        <Text style={styles.sectionTitle}>Course Preference</Text>
        <LeadDropdown label="Program" required value={selectedName(programOptions, preference?.programIds?.[0])} onPress={() => setModal('program')} error={showValidationErrors && !preference?.programIds?.[0] ? 'Program is required.' : null} />
        <LeadDropdown
          label="Preferred Course"
          required
          value={selectedName(courseOptions, preference?.courseId)}
          onPress={() => {
            if (!programId) {
              showToast('Please select a Program first.');
              return;
            }
            setModal('course');
          }}
          error={showValidationErrors && !preference?.courseId ? 'Preferred course is required.' : null}
        />
        {/* Shift dropdown REMOVED here */}
      </View>

      <Text style={styles.sectionTitle}>Lead Journey</Text>
      <LeadDropdown label="Channel" value={selectedName(channelOptions, form.leadJourney.channelId)} onPress={() => setModal('channel')} />
      <LeadDropdown label="Source" value={selectedName(sourceOptions, form.leadJourney.sourceIds?.[0])} onPress={() => setModal('source')} />
      <LeadDropdown label="Source Data" value={selectedName(sourceDataOptions, form.leadJourney.uniqueSourceId)} onPress={() => setModal('sourceData')} />

      <View onLayout={(event) => onStatusLayout?.(event.nativeEvent.layout.y)}>
        <LeadDropdown label="Status" required value={selectedName(statusOptions, form.leadJourney.leadStatusMasterId)} onPress={() => setModal('status')} error={showValidationErrors && !form.leadJourney.leadStatusMasterId ? 'Lead Status is required.' : null} />
      </View>

      <View onLayout={(event) => onSubStatusLayout?.(event.nativeEvent.layout.y)}>
        <LeadDropdown label="Sub Status" required value={selectedName(subStatusOptions, form.leadJourney.subStatusId)} onPress={() => setModal('subStatus')} error={showValidationErrors && !form.leadJourney.subStatusId ? 'Sub-status is required.' : null} />
      </View>

      <LeadDropdown label="Lead Owner" value={selectedName(ownerOptions, form.leadJourney.leadOwnerId)} onPress={() => setModal('owner')} />

      

      {renderModal('gender', 'Select Gender', genderOptions, form.gender)}
      {renderModal('state', 'Select State', stateOptions, form.stateId)}
      {renderModal('district', 'Select District', districtOptions, form.districtId)}
      {renderModal('taluka', 'Select Taluka', talukaOptions, form.talukaId)}
      {renderModal('caste', 'Select Caste', casteOptions, form.casteId)}
      {renderModal('program', 'Select Program', programOptions, preference?.programIds?.[0] || 0)}
      {renderModal('course', 'Select Course', courseOptions, preference?.courseId || 0)}
      {/* Shift modal renderer REMOVED here */}
      {renderModal('channel', 'Select Channel', channelOptions, form.leadJourney.channelId)}
      {renderModal('source', 'Select Source', sourceOptions, form.leadJourney.sourceIds?.[0] || 0)}
      {renderModal('sourceData', 'Select Source Data', sourceDataOptions, form.leadJourney.uniqueSourceId || 0)}
      {renderModal('status', 'Select Status', statusOptions, form.leadJourney.leadStatusMasterId)}
      {renderModal('subStatus', 'Select Sub Status', subStatusOptions, form.leadJourney.subStatusId)}
      {renderModal('owner', 'Select Lead Owner', ownerOptions, form.leadJourney.leadOwnerId)}
    </View>
  );
}

interface FieldProps { label: string; required?: boolean; value: string; onChangeText: (value: string) => void; onBlur?: () => void; placeholder?: string; keyboardType?: 'default' | 'email-address' | 'phone-pad' | 'numeric' | 'decimal-pad'; multiline?: boolean; autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters'; maxLength?: number; error?: string | null; onLayoutY?: (y: number) => void; }

function Field({ label, required = false, value, onChangeText, onBlur, placeholder, keyboardType = 'default', multiline = false, autoCapitalize = 'sentences', maxLength, error, onLayoutY }: FieldProps) {
  const hasError = Boolean(error);
  return (
    <View style={styles.fieldContainer} onLayout={(event) => onLayoutY?.(event.nativeEvent.layout.y)}>
      <Text style={styles.label}>{label}{required && <Text style={styles.required}> *</Text>}</Text>
      <TextInput value={value} onChangeText={onChangeText} onBlur={onBlur} placeholder={placeholder} placeholderTextColor="#A0A9AE" keyboardType={keyboardType} multiline={multiline} autoCapitalize={autoCapitalize} maxLength={maxLength} autoCorrect={false} style={[styles.input, hasError && styles.inputError, multiline && styles.multiline]} />
      {hasError && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 35 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: '#172126', marginTop: 14, marginBottom: 13, paddingLeft: 11, borderLeftWidth: 3, borderLeftColor: '#596AF0' },
  fieldContainer: { marginBottom: 14 },
  label: { fontSize: 11, fontWeight: '700', color: '#4F5A60', marginBottom: 6 },
  required: { color: '#E05252' },
  input: { minHeight: 46, backgroundColor: '#F8FAFB', borderWidth: 1, borderColor: '#E3E8EA', borderRadius: 12, paddingHorizontal: 12, color: '#172126', fontSize: 13 },
  inputError: { borderColor: '#E05252', backgroundColor: '#FFF7F7' },
  errorText: { marginTop: 5, fontSize: 10.5, color: '#E05252', fontWeight: '600' },
  multiline: { minHeight: 100, paddingTop: 12, paddingBottom: 12, textAlignVertical: 'top' },
});
