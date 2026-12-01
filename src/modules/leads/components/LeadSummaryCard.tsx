import React, {
  useEffect,
  useMemo,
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
} from 'react-native';
import Modal from '../../../components/TrackedModal';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { formatLeadAge, leadCreatedAt } from '../utils/leadValidation';

import { store } from '../../../store';
import { trackAnalyticsEvent } from '../../../analytics/mixpanelAnalytics';
import { showToast } from '../../../components/Toast';
import {
  getLeadDropdowns,
  getSubStatusesForStatus,
  updateLeadStatus,
  DropdownOption,
} from '../../../api/leadApi';

interface Props {
  lead: any;
  authUserId?: number;
  onStatusChanged?: () => void;
  onAgePress?: () => void;
  onOwnerPress?: () => void; // 👈 ADDED
}

export default function LeadSummaryCard({
  lead,
  authUserId,
  onStatusChanged,
  onAgePress,
  onOwnerPress, // 👈 ADDED
}: Props) {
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
    'status' | 'substatus' | null
  >(null);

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
      };

      await updateLeadStatus(payload);
      void trackAnalyticsEvent('Lead Status Changed', {
        from_status_id: Number(lead?.leadJourney?.leadStatusMasterId),
        to_status_id: Number(selectedStatusId),
      });
      setStatusRemark('');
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
  }) => (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableOpacity
        style={styles.modalBackdrop}
        activeOpacity={1}
        onPress={onClose}
      >
        <View style={styles.modalSheet}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{title}</Text>
            <TouchableOpacity onPress={onClose}>
              <MaterialIcons
                name="close"
                size={20}
                color="#646B7B"
              />
            </TouchableOpacity>
          </View>

          {data.length === 0 ? (
            <Text style={styles.modalEmpty}>No options available</Text>
          ) : (
            <FlatList
              data={data}
              keyExtractor={(item) => String(item.id)}
              renderItem={({ item }) => {
                const active =
                  Number(item.id) === Number(selectedId);

                return (
                  <TouchableOpacity
                    style={[
                      styles.modalRow,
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
                        active && styles.modalRowTextActive,
                      ]}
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
      </TouchableOpacity>
    </Modal>
  );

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
              <Text style={styles.codeText} numberOfLines={1} selectable>
                {lead.leadCode}
              </Text>
            </View>
          )}
          <Text style={styles.name} numberOfLines={1}>
            {lead?.studentName || '--'}
          </Text>

          <View style={styles.contactRow}>
            <MaterialIcons name="phone" size={14} color="#7C8496" />
            <Text style={styles.mobile}>{lead?.studentMobile || '--'}</Text>
          </View>

          <View style={styles.contactRow}>
            <MaterialIcons name="email" size={14} color="#7C8496" />
            <Text style={styles.email} numberOfLines={1}>
              {lead?.email || '--'}
            </Text>
          </View>
        </View>

        {/* LEAD AGE — opens Age & Metrics */}
        <TouchableOpacity
          style={styles.ageBadge}
          onPress={onAgePress}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={`Lead age ${formatLeadAge(leadCreatedAt(lead), lead?.leadAgeInDays)}. Open age and metrics`}
        >
          <Text style={styles.ageLabel}>AGE</Text>
          <Text style={styles.ageText} numberOfLines={2}>
            {formatLeadAge(leadCreatedAt(lead), lead?.leadAgeInDays)}
          </Text>
        </TouchableOpacity>
      </View>

      {/* STATUS & SUB-STATUS */}
      <View style={styles.statusRow}>
        {/* STATUS CHIP */}
        <TouchableOpacity
          style={styles.statusChip}
          activeOpacity={0.75}
          onPress={() => setOpenPicker('status')}
        >
          <View style={styles.statusDot} />
          <Text style={styles.statusText}>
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
          onPress={() => {
            if (!selectedStatusId) {
              showToast('Please select a status first');
              return;
            }
            setOpenPicker('substatus');
          }}
        >
          <Text style={styles.subStatusText}>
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

      {isDirty && (
        <View style={styles.remarkField}>
          <Text style={styles.remarkLabel}>Status change remark</Text>
          <TextInput
            value={statusRemark}
            onChangeText={setStatusRemark}
            placeholder="Add a reason or context for this status change"
            placeholderTextColor="#9AA0AE"
            multiline
            maxLength={500}
            textAlignVertical="top"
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
          style={styles.footerItem} 
          activeOpacity={0.7} 
          onPress={onOwnerPress}
        >
          <View style={styles.footerIcon}>
            <MaterialIcons name="person-outline" size={15} color="#596AF0" />
          </View>
          <View>
            <Text style={styles.footerLabel}>LEAD OWNER</Text>
            <Text style={styles.footerValue} numberOfLines={1}>
              {lead?.leadJourney?.leadOwnerName || '--'}
            </Text>
          </View>
        </TouchableOpacity>

        <View style={styles.footerItem}>
          <View style={styles.footerIcon}>
            <MaterialIcons name="language" size={15} color="#596AF0" />
          </View>
          <View style={styles.sourceContainer}>
            <Text style={styles.footerLabel}>SOURCE</Text>
            <Text style={styles.footerValue} numberOfLines={1}>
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
});
