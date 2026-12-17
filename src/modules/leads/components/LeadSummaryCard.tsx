import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  FlatList,
  TextInput,
  Platform,
  Pressable,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Modal from '../../../components/TrackedModal';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { formatLeadAge, leadCreatedAt, isAdmittedLeadStatus } from '../utils/leadValidation';

import { store } from '../../../store';
import { trackAnalyticsEvent } from '../../../analytics/mixpanelAnalytics';
import { showToast } from '../../../components/Toast';
import {
  getLeadDropdowns,
  getSubStatusesForStatus,
  getAdmissionDropdowns,
  getLookupDropdown,
  updateLeadStatus,
  AdmissionDropdowns,
  DropdownOption,
} from '../../../api/leadApi';

type AdmissionKey = 'academicYear' | 'organization' | 'campus' | 'program' | 'course';

const ADMISSION_FIELDS: { key: AdmissionKey; label: string; placeholder: string }[] = [
  { key: 'academicYear', label: 'Academic Year', placeholder: 'Select Academic Year' },
  { key: 'organization', label: 'Organization', placeholder: 'Select Organization' },
  { key: 'campus', label: 'Campus', placeholder: 'Select Campus' },
  { key: 'program', label: 'Program', placeholder: 'Select Program' },
  { key: 'course', label: 'Course', placeholder: 'Select Course' },
];

type AdmissionSelection = Partial<Record<AdmissionKey, DropdownOption>>;

interface Props {
  lead: any;
  authUserId?: number;
  onStatusChanged?: () => void;
  onAgePress?: () => void;
  onOwnerPress?: () => void; // 👈 ADDED
  onInputFocus?: (target: TextInput | null, extraBottom?: number) => void;
}

export default function LeadSummaryCard({
  lead,
  authUserId,
  onStatusChanged,
  onAgePress,
  onOwnerPress, // 👈 ADDED
  onInputFocus,
}: Props) {
  const insets = useSafeAreaInsets();
  const statusRemarkInputRef = useRef<TextInput | null>(null);
  /* =======================================================
     STATE
  ======================================================= */

  const [statuses, setStatuses] = useState<DropdownOption[]>([]);
  const [subStatuses, setSubStatuses] = useState<DropdownOption[]>([]);

  const [selectedStatusId, setSelectedStatusId] = useState<number | null>(
    lead?.leadJourney?.leadStatusMasterId ?? null,
  );

  const [selectedSubStatusId, setSelectedSubStatusId] = useState<number | null>(
    lead?.leadJourney?.subStatusId ?? null,
  );

  const [selectedStatusName, setSelectedStatusName] = useState<string>(
    lead?.leadJourney?.leadStatusName ?? '',
  );

  const [selectedSubStatusName, setSelectedSubStatusName] = useState<string>(
    lead?.leadJourney?.subStatusName ?? '',
  );

  const [openPicker, setOpenPicker] = useState<
    'status' | 'substatus' | AdmissionKey | null
  >(null);

  /* ---- Admission details (only used when the new status is Admitted) ---- */
  const [admissionOptions, setAdmissionOptions] = useState<AdmissionDropdowns | null>(null);
  const [courseOptions, setCourseOptions] = useState<DropdownOption[]>([]);
  const [admission, setAdmission] = useState<AdmissionSelection>({});
  const [admissionLoading, setAdmissionLoading] = useState(false);
  // Admission details are only needed while moving a lead TO Admitted. Once the lead is saved as
  // Admitted, the selected status equals the saved one and the panel hides again.
  const isAdmittedSelected =
    isAdmittedLeadStatus(selectedStatusName) &&
    selectedStatusId != null &&
    selectedStatusId !== (lead?.leadJourney?.leadStatusMasterId ?? null);

  const [saving, setSaving] = useState(false);
  const [statusRemark, setStatusRemark] = useState('');

  /* =======================================================
     EFFECT 1 — LOAD STATUS MASTER ONCE
  ======================================================= */

  useEffect(() => {
    (async () => {
      try {
        const dropdowns = await getLeadDropdowns();
        setStatuses(dropdowns.LeadStatus?.data ?? []);
      } catch (e) {
        console.log('[LeadSummaryCard] load statuses failed', e);
      }
    })();
  }, []);

  /* =======================================================
     EFFECT 2 — LOAD SUBSTATUSES WHEN STATUS CHANGES
  ======================================================= */

  useEffect(() => {
    if (!selectedStatusId) {
      setSubStatuses([]);
      return;
    }

    (async () => {
      try {
        const list = await getSubStatusesForStatus(selectedStatusId);
        setSubStatuses(list);
      } catch (e) {
        console.log('[LeadSummaryCard] load substatuses failed', e);
      }
    })();
  }, [selectedStatusId]);

  /* =======================================================
     EFFECT 2b — LOAD ADMISSION DROPDOWNS WHEN ADMITTED IS PICKED
  ======================================================= */

  useEffect(() => {
    if (!isAdmittedSelected || admissionOptions) return;
    let cancelled = false;
    setAdmissionLoading(true);
    (async () => {
      const opts = await getAdmissionDropdowns();
      if (cancelled) return;
      setAdmissionOptions(opts);
      // Pre-select when there is only one choice (e.g. a single academic year or organization).
      setAdmission(prev => ({
        ...prev,
        academicYear: prev.academicYear ?? (opts.AcademicYear.length === 1 ? opts.AcademicYear[0] : undefined),
        organization: prev.organization ?? (opts.Organization.length === 1 ? opts.Organization[0] : undefined),
      }));
      setAdmissionLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [isAdmittedSelected, admissionOptions]);

  /* Courses depend on the chosen Program */
  const admissionProgramId = admission.program?.id;
  useEffect(() => {
    if (!admissionProgramId) {
      setCourseOptions([]);
      return;
    }
    let cancelled = false;
    (async () => {
      const list = await getLookupDropdown('Course', admissionProgramId);
      if (!cancelled) setCourseOptions(list);
    })();
    return () => {
      cancelled = true;
    };
  }, [admissionProgramId]);

  /* =======================================================
     EFFECT 3 — RESYNC WHEN LEAD PROP REFRESHES
  ======================================================= */

  useEffect(() => {
    setSelectedStatusId(lead?.leadJourney?.leadStatusMasterId ?? null);
    setSelectedSubStatusId(lead?.leadJourney?.subStatusId ?? null);
    setSelectedStatusName(lead?.leadJourney?.leadStatusName ?? '');
    setSelectedSubStatusName(lead?.leadJourney?.subStatusName ?? '');
  }, [
    lead?.leadJourney?.leadStatusMasterId,
    lead?.leadJourney?.subStatusId,
    lead?.leadJourney?.leadStatusName,
    lead?.leadJourney?.subStatusName,
  ]);

  /* =======================================================
     DIRTY CHECK
  ======================================================= */

  const isDirty = useMemo(() => {
    const originalStatusId =
      lead?.leadJourney?.leadStatusMasterId ?? null;
    const originalSubStatusId =
      lead?.leadJourney?.subStatusId ?? null;

    const statusChanged =
      selectedStatusId != null &&
      selectedStatusId !== originalStatusId;
    const subStatusChanged =
      selectedSubStatusId != null &&
      selectedSubStatusId !== originalSubStatusId;

    return statusChanged || subStatusChanged;
  }, [
    selectedStatusId,
    selectedSubStatusId,
    lead?.leadJourney?.leadStatusMasterId,
    lead?.leadJourney?.subStatusId,
  ]);

  /* =======================================================
     CANCEL HANDLER
  ======================================================= */

  const handleCancel = () => {
    setSelectedStatusId(lead?.leadJourney?.leadStatusMasterId ?? null);
    setSelectedSubStatusId(lead?.leadJourney?.subStatusId ?? null);
    setSelectedStatusName(lead?.leadJourney?.leadStatusName ?? '');
    setSelectedSubStatusName(lead?.leadJourney?.subStatusName ?? '');
    setStatusRemark('');
    setAdmission({});
  };

  /* =======================================================
     SAVE HANDLER
  ======================================================= */

  const handleSave = async () => {
    if (!isDirty || saving) return;

    if (!selectedStatusId || !selectedSubStatusId) {
      showToast('Please select both status and sub-status');
      return;
    }

    if (isAdmittedSelected) {
      const missing = ADMISSION_FIELDS.find(f => !admission[f.key]?.id);
      if (missing) {
        showToast(`Please select ${missing.label}`);
        return;
      }
    }

    const effectiveUserId =
      authUserId ?? store.getState().auth.user?.loginId;

    if (!effectiveUserId) {
      showToast('Unable to identify user session');
      return;
    }

    setSaving(true);

    try {
      const payload = {
        leadId: lead.id,
        leadStatusId: Number(selectedStatusId),
        subStatusId: Number(selectedSubStatusId),
        changedBy: Number(effectiveUserId),
        nextActionAt: null,
        remarks: statusRemark.trim(),
        ...(isAdmittedSelected
          ? {
              admission: {
                academicYearId: Number(admission.academicYear?.id),
                organizationId: Number(admission.organization?.id),
                campusId: Number(admission.campus?.id),
                programId: Number(admission.program?.id),
                courseId: Number(admission.course?.id),
              },
            }
          : {}),
      };

      await updateLeadStatus(payload);
      void trackAnalyticsEvent('Lead Status Changed', {
        from_status_id: Number(lead?.leadJourney?.leadStatusMasterId),
        to_status_id: Number(selectedStatusId),
      });
      setStatusRemark('');
      setAdmission({});
      showToast('Lead status updated successfully');
      onStatusChanged?.();
    } catch (err: any) {
      const errorMsg =
        err?.response?.data?.message ??
        err?.message ??
        'Failed to update lead status';
      showToast(errorMsg);
    } finally {
      setSaving(false);
    }
  };

  /* =======================================================
     PICKER MODAL
  ======================================================= */

  const PickerModal = ({
    visible,
    title,
    data,
    selectedId,
    onPick,
    onClose,
  }: {
    visible: boolean;
    title: string;
    data: DropdownOption[];
    selectedId: number | null;
    onPick: (option: DropdownOption) => void;
    onClose: () => void;
  }) => {
    const sheetContent = (
      <View
        style={[
          styles.modalSheet,
          Platform.OS === 'ios' && styles.iosModalSheet,
        ]}
      >
        <View style={styles.modalHeader}>
          <Text
            style={styles.modalTitle}
            numberOfLines={Platform.OS === 'ios' ? 1 : undefined}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            {title}
          </Text>
          <TouchableOpacity
            onPress={onClose}
            hitSlop={
              Platform.OS === 'ios'
                ? { top: 10, bottom: 10, left: 10, right: 10 }
                : undefined
            }
            accessibilityRole="button"
            accessibilityLabel="Close picker"
          >
            <MaterialIcons
              name="close"
              size={20}
              color="#646B7B"
            />
          </TouchableOpacity>
        </View>

        {data.length === 0 ? (
          <Text
            style={styles.modalEmpty}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            No options available
          </Text>
        ) : (
          <FlatList
            data={data}
            keyExtractor={(item) => String(item.id)}
            contentInsetAdjustmentBehavior={Platform.OS === 'ios' ? 'never' : undefined}
            keyboardShouldPersistTaps={Platform.OS === 'ios' ? 'handled' : undefined}
            keyboardDismissMode={Platform.OS === 'ios' ? 'on-drag' : undefined}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => {
              const active =
                Number(item.id) === Number(selectedId);

              return (
                <TouchableOpacity
                  style={[
                    styles.modalRow,
                    Platform.OS === 'ios' && styles.iosModalRow,
                    active && styles.modalRowActive,
                  ]}
                  onPress={() => {
                    onPick(item);
                    onClose();
                  }}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.modalRowText,
                      Platform.OS === 'ios' && { flexShrink: 1 },
                      active && styles.modalRowTextActive,
                    ]}
                    maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                  >
                    {item.name}
                  </Text>

                  {active && (
                    <MaterialIcons
                      name="check"
                      size={18}
                      color="#596AF0"
                    />
                  )}
                </TouchableOpacity>
              );
            }}
          />
        )}
      </View>
    );

    return (
      <Modal
        visible={visible}
        transparent
        animationType="fade"
        presentationStyle={Platform.OS === 'ios' ? 'overFullScreen' : undefined}
        onRequestClose={onClose}
      >
        {Platform.OS === 'ios' ? (
          <View
            style={[
              styles.modalBackdrop,
              { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 },
            ]}
          >
            <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
            {sheetContent}
          </View>
        ) : (
          <TouchableOpacity
            style={styles.modalBackdrop}
            activeOpacity={1}
            onPress={onClose}
          >
            {sheetContent}
          </TouchableOpacity>
        )}
      </Modal>
    );
  };

  return (
    <View style={styles.card}>
      {/* TOP PROFILE */}
      <View style={styles.topRow}>
        <View style={styles.avatar}>
          <MaterialIcons name="person" size={28} color="#596AF0" />
        </View>

        <View style={styles.nameContainer}>
          {!!lead?.leadCode && (
            <View style={styles.codeChip}>
              <MaterialIcons name="tag" size={12} color="#596AF0" />
              <Text
                style={[styles.codeText, Platform.OS === 'ios' && styles.tabularNums]}
                numberOfLines={1}
                selectable
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
              >
                {lead.leadCode}
              </Text>
            </View>
          )}
          <Text
            style={styles.name}
            numberOfLines={1}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            {lead?.studentName || '--'}
          </Text>

          <View style={styles.contactRow}>
            <MaterialIcons name="phone" size={14} color="#7C8496" />
            <Text
              style={[styles.mobile, Platform.OS === 'ios' && styles.tabularNums]}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              {lead?.studentMobile || '--'}
            </Text>
          </View>

          <View style={styles.contactRow}>
            <MaterialIcons name="email" size={14} color="#7C8496" />
            <Text
              style={styles.email}
              numberOfLines={1}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              {lead?.email || '--'}
            </Text>
          </View>
        </View>

        {/* LEAD AGE — opens Age & Metrics */}
        <TouchableOpacity
          style={[styles.ageBadge, Platform.OS === 'ios' && styles.iosAgeBadge]}
          onPress={onAgePress}
          activeOpacity={0.7}
          hitSlop={
            Platform.OS === 'ios'
              ? { top: 4, bottom: 4, left: 4, right: 4 }
              : undefined
          }
          accessibilityRole="button"
          accessibilityLabel={`Lead age ${formatLeadAge(leadCreatedAt(lead), lead?.leadAgeInDays)}. Open age and metrics`}
        >
          <Text
            style={styles.ageLabel}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
          >
            AGE
          </Text>
          <Text
            style={[styles.ageText, Platform.OS === 'ios' && styles.tabularNums]}
            numberOfLines={2}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
          >
            {formatLeadAge(leadCreatedAt(lead), lead?.leadAgeInDays)}
          </Text>
        </TouchableOpacity>
      </View>

      {/* STATUS & SUB-STATUS */}
      <View style={styles.statusRow}>
        {/* STATUS CHIP */}
        <TouchableOpacity
          style={[styles.statusChip, Platform.OS === 'ios' && { maxWidth: '100%' }]}
          activeOpacity={0.75}
          hitSlop={
            Platform.OS === 'ios'
              ? { top: 6, bottom: 6, left: 4, right: 4 }
              : undefined
          }
          accessibilityRole="button"
          accessibilityLabel="Select lead status"
          onPress={() => setOpenPicker('status')}
        >
          <View style={styles.statusDot} />
          <Text
            style={[styles.statusText, Platform.OS === 'ios' && { flexShrink: 1 }]}
            numberOfLines={Platform.OS === 'ios' ? 1 : undefined}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
          >
            {selectedStatusName || lead?.leadJourney?.leadStatusName || 'Select Status'}
          </Text>

          <MaterialIcons
            name="arrow-drop-down"
            size={18}
            color="#FFFFFF"
            style={styles.dropdownIcon}
          />
        </TouchableOpacity>

        {/* SUB-STATUS CHIP */}
        <TouchableOpacity
          style={styles.subStatusChip}
          activeOpacity={0.75}
          hitSlop={
            Platform.OS === 'ios'
              ? { top: 6, bottom: 6, left: 4, right: 4 }
              : undefined
          }
          accessibilityRole="button"
          accessibilityLabel="Select lead sub-status"
          onPress={() => {
            if (!selectedStatusId) {
              showToast('Please select a status first');
              return;
            }
            setOpenPicker('substatus');
          }}
        >
          <Text
            style={[styles.subStatusText, Platform.OS === 'ios' && { flexShrink: 1 }]}
            numberOfLines={Platform.OS === 'ios' ? 1 : undefined}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
          >
            {selectedSubStatusName || lead?.leadJourney?.subStatusName || 'Select Sub-status'}
          </Text>

          <MaterialIcons
            name="arrow-drop-down"
            size={18}
            color="#646B7B"
            style={styles.dropdownIcon}
          />
        </TouchableOpacity>

        {/* ACTION BUTTONS (WHEN STATUS/SUBSTATUS CHANGED) */}
        {isDirty && (
          <View style={styles.actionButtons}>
            <TouchableOpacity
              style={[
                styles.saveButton,
                saving && { opacity: 0.6 },
              ]}
              onPress={handleSave}
              disabled={saving}
              activeOpacity={0.8}
              hitSlop={
                Platform.OS === 'ios'
                  ? { top: 6, bottom: 6, left: 6, right: 6 }
                  : undefined
              }
              accessibilityRole="button"
              accessibilityLabel="Save status"
            >
              {saving ? (
                <ActivityIndicator
                  size="small"
                  color="#FFFFFF"
                />
              ) : (
                <MaterialIcons
                  name="check"
                  size={18}
                  color="#FFFFFF"
                />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.cancelButton}
              onPress={handleCancel}
              disabled={saving}
              activeOpacity={0.8}
              hitSlop={
                Platform.OS === 'ios'
                  ? { top: 6, bottom: 6, left: 6, right: 6 }
                  : undefined
              }
              accessibilityRole="button"
              accessibilityLabel="Cancel status change"
            >
              <MaterialIcons
                name="close"
                size={18}
                color="#646B7B"
              />
            </TouchableOpacity>
          </View>
        )}
      </View>

      {isAdmittedSelected && (
        <View style={styles.admissionPanel}>
          <Text
            style={styles.admissionTitle}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            Admission details
          </Text>
          {admissionLoading && <ActivityIndicator size="small" color="#596AF0" />}
          {ADMISSION_FIELDS.map(f => {
            const disabled = f.key === 'course' && !admission.program;
            const value = admission[f.key]?.name;
            return (
              <View key={f.key} style={styles.admissionField}>
                <Text
                  style={styles.remarkLabel}
                  maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
                >
                  {f.label.toUpperCase()} <Text style={styles.requiredStar}>*</Text>
                </Text>
                <TouchableOpacity
                  style={[
                    styles.admissionSelect,
                    Platform.OS === 'ios' && styles.iosAdmissionSelect,
                    disabled && styles.admissionSelectDisabled,
                  ]}
                  activeOpacity={0.75}
                  disabled={disabled}
                  onPress={() => setOpenPicker(f.key)}
                  accessibilityRole="button"
                  accessibilityLabel={f.label}
                >
                  <Text
                    style={[styles.admissionSelectText, !value && styles.admissionPlaceholder]}
                    numberOfLines={1}
                    maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                  >
                    {value || (disabled ? 'Select Program first' : f.placeholder)}
                  </Text>
                  <MaterialIcons name="arrow-drop-down" size={20} color="#646B7B" />
                </TouchableOpacity>
              </View>
            );
          })}
        </View>
      )}

      {isDirty && (
        <View style={styles.remarkField}>
          <Text
            style={styles.remarkLabel}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            Status change remark
          </Text>
          <TextInput
            ref={Platform.OS === 'ios' ? statusRemarkInputRef : undefined}
            value={statusRemark}
            onChangeText={setStatusRemark}
            onFocus={
              Platform.OS === 'ios'
                ? () => onInputFocus?.(statusRemarkInputRef.current, 24)
                : undefined
            }
            placeholder="Add a reason or context for this status change"
            placeholderTextColor="#9AA0AE"
            multiline
            maxLength={500}
            textAlignVertical="top"
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            style={styles.remarkInput}
            accessibilityLabel="Status change remark"
          />
        </View>
      )}

      <View style={styles.divider} />

      {/* FOOTER INFO */}
      <View style={styles.footer}>
        {/* 👇 CLICKABLE LEAD OWNER 👇 */}
        <TouchableOpacity
          style={[styles.footerItem, Platform.OS === 'ios' && styles.iosFooterItem]}
          activeOpacity={0.7}
          onPress={onOwnerPress}
          accessibilityRole="button"
          accessibilityLabel="View ownership history"
        >
          <View style={styles.footerIcon}>
            <MaterialIcons name="person-outline" size={15} color="#596AF0" />
          </View>
          <View style={Platform.OS === 'ios' ? styles.sourceContainer : undefined}>
            <Text
              style={styles.footerLabel}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
            >
              LEAD OWNER
            </Text>
            <Text
              style={styles.footerValue}
              numberOfLines={1}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              {lead?.leadJourney?.leadOwnerName || '--'}
            </Text>
          </View>
        </TouchableOpacity>

        <View style={styles.footerItem}>
          <View style={styles.footerIcon}>
            <MaterialIcons name="language" size={15} color="#596AF0" />
          </View>
          <View style={styles.sourceContainer}>
            <Text
              style={styles.footerLabel}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
            >
              SOURCE
            </Text>
            <Text
              style={styles.footerValue}
              numberOfLines={1}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              {lead?.leadJourney?.sourceNames?.join(', ') || '--'}
            </Text>
          </View>
        </View>
      </View>

      {/* ============================================
          PICKER MODALS
      ============================================ */}
      <PickerModal
        visible={openPicker === 'status'}
        title="Select Status"
        data={statuses}
        selectedId={selectedStatusId}
        onPick={(opt) => {
          setSelectedStatusId(Number(opt.id));
          setSelectedStatusName(opt.name);

          // Reset substatus — must be re-picked
          setSelectedSubStatusId(null);
          setSelectedSubStatusName('');
        }}
        onClose={() => setOpenPicker(null)}
      />

      {ADMISSION_FIELDS.map(f => {
        const data =
          f.key === 'course'
            ? courseOptions
            : admissionOptions?.[
                ({
                  academicYear: 'AcademicYear',
                  organization: 'Organization',
                  campus: 'Campus',
                  program: 'Program',
                } as const)[f.key as Exclude<AdmissionKey, 'course'>]
              ] ?? [];
        return (
          <PickerModal
            key={f.key}
            visible={openPicker === f.key}
            title={`Select ${f.label}`}
            data={data}
            selectedId={admission[f.key]?.id != null ? Number(admission[f.key]?.id) : null}
            onPick={opt =>
              setAdmission(prev => ({
                ...prev,
                [f.key]: opt,
                // Changing the Program invalidates the chosen Course.
                ...(f.key === 'program' ? { course: undefined } : {}),
              }))
            }
            onClose={() => setOpenPicker(null)}
          />
        );
      })}

      <PickerModal
        visible={openPicker === 'substatus'}
        title="Select Sub Status"
        data={subStatuses}
        selectedId={selectedSubStatusId}
        onPick={(opt) => {
          setSelectedSubStatusId(Number(opt.id));
          setSelectedSubStatusName(opt.name);
        }}
        onClose={() => setOpenPicker(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 14,
    marginTop: 12,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E8EAF1',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  topRow: { flexDirection: 'row', alignItems: 'flex-start' },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: '#EEF0FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  nameContainer: { flex: 1, minWidth: 0 },
  name: { fontSize: 17, fontWeight: '700', color: '#252A3A' },
  codeChip: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF0FE',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
    marginBottom: 4,
  },
  codeText: { marginLeft: 3, fontSize: 11, fontWeight: '700', color: '#596AF0', letterSpacing: 0.3 },
  contactRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
  mobile: { marginLeft: 6, fontSize: 12, color: '#596274' },
  email: { marginLeft: 6, fontSize: 12, color: '#7C8496', flexShrink: 1 },
  ageBadge: {
    minWidth: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: '#F4F5F9',
  },
  ageLabel: {
    fontSize: 8,
    fontWeight: '700',
    color: '#9AA0AE',
    letterSpacing: 0.6,
  },
  ageText: {
    maxWidth: 82,
    marginTop: 2,
    fontSize: 13,
    fontWeight: '700',
    color: '#596274',
    textAlign: 'center',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: 16,
  },
  remarkField: {
    marginTop: 12,
  },
  admissionPanel: {
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#F6F7FD',
    borderWidth: 1,
    borderColor: '#E3E6F8',
  },
  admissionTitle: { fontSize: 13, fontWeight: '700', color: '#252A3A', marginBottom: 4 },
  admissionField: { marginTop: 10 },
  requiredStar: { color: '#E5484D' },
  admissionSelect: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#D9DDEB',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  admissionSelectDisabled: { backgroundColor: '#EEF0F5' },
  admissionSelectText: { flex: 1, fontSize: 13, color: '#252A3A' },
  admissionPlaceholder: { color: '#9AA0AE' },
  remarkLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#596274',
    marginBottom: 6,
  },
  remarkInput: {
    minHeight: 64,
    borderWidth: 1,
    borderColor: '#E3E5EC',
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12,
    color: '#252A3A',
    backgroundColor: '#FFFFFF',
  },
  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#596AF0',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 9,
    marginTop: 4,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
    marginRight: 6,
  },
  statusText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  subStatusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 8,
    marginTop: 4,
    maxWidth: '100%',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 9,
    backgroundColor: '#F4F5F9',
    borderWidth: 1,
    borderColor: '#E3E5EC',
  },
  subStatusText: {
    color: '#646B7B',
    fontSize: 11,
    fontWeight: '600',
  },
  dropdownIcon: {
    marginLeft: 2,
  },
  actionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 8,
    marginTop: 4,
  },
  saveButton: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: '#596AF0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: '#F4F5F9',
    borderWidth: 1,
    borderColor: '#E3E5EC',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
  divider: {
    height: 1,
    backgroundColor: '#ECEEF3',
    marginTop: 16,
  },
  footer: {
    flexDirection: 'row',
    marginTop: 14,
  },
  footerItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 0,
  },
  footerIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: '#F0F1FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  sourceContainer: {
    flex: 1,
    minWidth: 0,
  },
  footerLabel: {
    fontSize: 8,
    fontWeight: '700',
    color: '#9AA0AE',
    letterSpacing: 0.5,
  },
  footerValue: {
    marginTop: 2,
    fontSize: 11,
    fontWeight: '600',
    color: '#454C5C',
  },
  /* ---------- Modal ---------- */
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 22, 30, 0.45)',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    maxHeight: '75%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  modalTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#252A3A',
  },
  modalEmpty: {
    fontSize: 12,
    color: '#9298A7',
    paddingVertical: 16,
    textAlign: 'center',
  },
  modalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: 9,
  },
  modalRowActive: {
    backgroundColor: '#EEF0FF',
  },
  modalRowText: {
    fontSize: 12,
    color: '#414858',
    fontWeight: '600',
  },
  modalRowTextActive: {
    color: '#596AF0',
    fontWeight: '700',
  },
  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
  iosAgeBadge: {
    minHeight: 44,
  },
  iosAdmissionSelect: {
    minHeight: 44,
  },
  iosFooterItem: {
    minHeight: 44,
  },
  iosModalSheet: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
  },
  iosModalRow: {
    minHeight: 44,
  },
});
