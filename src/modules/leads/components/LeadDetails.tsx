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
  Modal,
  FlatList,
} from 'react-native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

import { store } from '../../../store';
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
}

export default function LeadDetails({
  lead,
  authUserId,
  onStatusChanged,
}: Props) {
  /* =======================================================
     EXISTING PRESENTATIONAL ITEM (UNCHANGED)
  ======================================================= */

  const DetailItem = ({
    icon,
    label,
    value,
  }: {
    icon: string;
    label: string;
    value: any;
  }) => (
    <View style={styles.item}>
      <View style={styles.iconBox}>
        <MaterialIcons
          name={icon}
          size={17}
          color="#596AF0"
        />
      </View>

      <View style={styles.itemContent}>
        <Text style={styles.label}>
          {label}
        </Text>

        <Text
          style={styles.value}
          numberOfLines={3}
        >
          {value || '--'}
        </Text>
      </View>
    </View>
  );

  /* =======================================================
     STATE
  ======================================================= */

  const [statuses, setStatuses] =
    useState<DropdownOption[]>([]);

  const [subStatuses, setSubStatuses] =
    useState<DropdownOption[]>([]);

  const [
    selectedStatusId,
    setSelectedStatusId,
  ] = useState<number | null>(
    lead?.leadJourney
      ?.leadStatusMasterId ?? null,
  );

  const [
    selectedSubStatusId,
    setSelectedSubStatusId,
  ] = useState<number | null>(
    lead?.leadJourney?.subStatusId ??
      null,
  );

  const [
    selectedStatusName,
    setSelectedStatusName,
  ] = useState<string>(
    lead?.leadJourney
      ?.leadStatusName ?? '',
  );

  const [
    selectedSubStatusName,
    setSelectedSubStatusName,
  ] = useState<string>(
    lead?.leadJourney
      ?.subStatusName ?? '',
  );

  const [openPicker, setOpenPicker] =
    useState<
      'status' | 'substatus' | null
    >(null);

  const [saving, setSaving] =
    useState(false);

  /* =======================================================
     EFFECT 1 — LOAD STATUS MASTER ONCE
  ======================================================= */

  useEffect(() => {
    (async () => {
      try {
        const dropdowns =
          await getLeadDropdowns();

        setStatuses(
          dropdowns.LeadStatus?.data ??
            [],
        );
      } catch (e) {
        console.log(
          '[LeadDetails] load statuses failed',
          e,
        );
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
        const list =
          await getSubStatusesForStatus(
            selectedStatusId,
          );

        setSubStatuses(list);
      } catch (e) {
        console.log(
          '[LeadDetails] load substatuses failed',
          e,
        );
      }
    })();
  }, [selectedStatusId]);

  /* =======================================================
     EFFECT 3 — RESYNC WHEN LEAD PROP REFRESHES
  ======================================================= */

  useEffect(() => {
    setSelectedStatusId(
      lead?.leadJourney
        ?.leadStatusMasterId ?? null,
    );

    setSelectedSubStatusId(
      lead?.leadJourney?.subStatusId ??
        null,
    );

    setSelectedStatusName(
      lead?.leadJourney
        ?.leadStatusName ?? '',
    );

    setSelectedSubStatusName(
      lead?.leadJourney
        ?.subStatusName ?? '',
    );
  }, [
    lead?.leadJourney
      ?.leadStatusMasterId,
    lead?.leadJourney?.subStatusId,
    lead?.leadJourney?.leadStatusName,
    lead?.leadJourney?.subStatusName,
  ]);

  /* =======================================================
     DIRTY CHECK
  ======================================================= */

  const isDirty = useMemo(() => {
    const originalStatusId =
      lead?.leadJourney
        ?.leadStatusMasterId ?? null;

    const originalSubStatusId =
      lead?.leadJourney?.subStatusId ??
      null;

    const statusChanged =
      selectedStatusId != null &&
      selectedStatusId !==
        originalStatusId;

    const subStatusChanged =
      selectedSubStatusId != null &&
      selectedSubStatusId !==
        originalSubStatusId;

    return (
      statusChanged || subStatusChanged
    );
  }, [
    selectedStatusId,
    selectedSubStatusId,
    lead?.leadJourney
      ?.leadStatusMasterId,
    lead?.leadJourney?.subStatusId,
  ]);

  /* =======================================================
     SAVE HANDLER
  ======================================================= */

  const handleSave = async () => {
    if (!isDirty || saving) return;

    if (
      !selectedStatusId ||
      !selectedSubStatusId
    ) {
      console.log(
        '[LeadDetails] missing status/substatus',
      );
      showToast('Please select both status and sub-status');
      return;
    }

    const effectiveUserId =
      authUserId ??
      store.getState().auth.user?.loginId;

    if (!effectiveUserId) {
      console.log(
        '[LeadDetails] authUserId missing',
      );
      showToast('Unable to identify user session');
      return;
    }

    try {
      setSaving(true);

      const payload = {
        leadId: lead.id,
        leadStatusId:
          Number(selectedStatusId),
        subStatusId:
          Number(selectedSubStatusId),
        changedBy: Number(effectiveUserId),
        nextActionAt: null,
        remarks: lead?.remarks ?? '',
      };

      console.log(
        '[LeadDetails] updateLeadStatus payload =>',
        JSON.stringify(
          payload,
          null,
          2,
        ),
      );

      await updateLeadStatus(payload);

      showToast('Lead status updated successfully');
      onStatusChanged?.();
    } catch (err: any) {
      const errorMsg =
        err?.response?.data?.message ??
        err?.message ??
        'Failed to update lead status';
      console.log(
        '[LeadDetails] updateLeadStatus ERROR =>',
        errorMsg,
      );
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
    onPick: (opt: DropdownOption) => void;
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
          <Text style={styles.modalTitle}>
            {title}
          </Text>

          {data.length === 0 ? (
            <Text
              style={styles.modalEmpty}
            >
              No options available
            </Text>
          ) : (
            <FlatList
              data={data}
              keyExtractor={(it) =>
                String(it.id)
              }
              style={{ maxHeight: 340 }}
              renderItem={({ item }) => {
                const active =
                  String(item.id) ===
                  String(selectedId);

                return (
                  <TouchableOpacity
                    style={[
                      styles.modalRow,
                      active &&
                        styles.modalRowActive,
                    ]}
                    onPress={() => {
                      onPick(item);
                      onClose();
                    }}
                    activeOpacity={0.75}
                  >
                    <Text
                      style={[
                        styles.modalRowText,
                        active &&
                          styles.modalRowTextActive,
                      ]}
                    >
                      {item.name}
                    </Text>

                    {active && (
                      <MaterialIcons
                        name="check"
                        size={16}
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

  /* =======================================================
     RENDER
  ======================================================= */

  return (
    <View style={styles.container}>
      {/* ============================================
          CONTACT INFORMATION (UNCHANGED)
      ============================================ */}
      <View style={styles.card}>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionIcon}>
            <MaterialIcons
              name="person-outline"
              size={18}
              color="#596AF0"
            />
          </View>

          <View>
            <Text style={styles.sectionTitle}>
              Contact Information
            </Text>

            <Text
              style={styles.sectionSubtitle}
            >
              Student and parent details
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.grid}>
          <DetailItem
            icon="person-outline"
            label="Student Name"
            value={lead.studentName}
          />

          <DetailItem
            icon="email"
            label="Email"
            value={lead.email}
          />

          <DetailItem
            icon="phone"
            label="Student Mobile"
            value={lead.studentMobile}
          />

          <DetailItem
            icon="phone"
            label="Parent Mobile"
            value={lead.parentMobile}
          />
        </View>
      </View>

      {/* ============================================
          LEAD JOURNEY (MODIFIED)
      ============================================ */}
      <View style={styles.card}>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionIcon}>
            <MaterialIcons
              name="trending-up"
              size={18}
              color="#596AF0"
            />
          </View>

          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>
              Lead Journey
            </Text>

            <Text
              style={styles.sectionSubtitle}
            >
              Current lead ownership and
              status
            </Text>
          </View>

          {isDirty && (
            <TouchableOpacity
              style={[
                styles.tickButton,
                saving && {
                  opacity: 0.6,
                },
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
          )}
        </View>

        <View style={styles.divider} />

        <View style={styles.grid}>
          <DetailItem
            icon="person"
            label="Lead Owner"
            value={
              lead.leadJourney
                ?.leadOwnerName
            }
          />

          <DetailItem
            icon="share"
            label="Channel"
            value={
              lead.leadJourney
                ?.channelName
            }
          />

          {/* ---- STATUS PICKER ---- */}
          <TouchableOpacity
            style={styles.item}
            activeOpacity={0.75}
            onPress={() =>
              setOpenPicker('status')
            }
          >
            <View style={styles.iconBox}>
              <MaterialIcons
                name="flag"
                size={17}
                color="#596AF0"
              />
            </View>

            <View style={styles.itemContent}>
              <Text style={styles.label}>
                Status
              </Text>

              <View style={styles.valueRow}>
                <Text
                  style={styles.value}
                  numberOfLines={1}
                >
                  {selectedStatusName ||
                    '--'}
                </Text>

                <MaterialIcons
                  name="arrow-drop-down"
                  size={18}
                  color="#596AF0"
                />
              </View>
            </View>
          </TouchableOpacity>

          {/* ---- SUB STATUS PICKER ---- */}
          <TouchableOpacity
            style={styles.item}
            activeOpacity={0.75}
            onPress={() => {
              if (!selectedStatusId)
                return;
              setOpenPicker('substatus');
            }}
          >
            <View style={styles.iconBox}>
              <MaterialIcons
                name="label-outline"
                size={17}
                color="#596AF0"
              />
            </View>

            <View style={styles.itemContent}>
              <Text style={styles.label}>
                Sub Status
              </Text>

              <View style={styles.valueRow}>
                <Text
                  style={styles.value}
                  numberOfLines={1}
                >
                  {selectedSubStatusName ||
                    '--'}
                </Text>

                <MaterialIcons
                  name="arrow-drop-down"
                  size={18}
                  color="#596AF0"
                />
              </View>
            </View>
          </TouchableOpacity>

          <DetailItem
            icon="language"
            label="Source"
            value={
              lead.leadJourney?.sourceNames?.join(
                ', ',
              )
            }
          />

          <DetailItem
            icon="event"
            label="Next Follow-up"
            value={
              lead.leadJourney?.nextActionAt
            }
          />
        </View>
      </View>

      {/* ============================================
          REMARKS (UNCHANGED)
      ============================================ */}
      <View style={styles.card}>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionIcon}>
            <MaterialIcons
              name="notes"
              size={18}
              color="#596AF0"
            />
          </View>

          <View>
            <Text style={styles.sectionTitle}>
              Remarks
            </Text>

            <Text
              style={styles.sectionSubtitle}
            >
              Additional information
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.remarksBox}>
          <Text style={styles.remarksText}>
            {lead.remarks || '--'}
          </Text>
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
          setSelectedStatusId(
            Number(opt.id),
          );
          setSelectedStatusName(opt.name);

          // Reset substatus — must be re-picked
          setSelectedSubStatusId(null);
          setSelectedSubStatusName('');
        }}
        onClose={() => setOpenPicker(null)}
      />

      <PickerModal
        visible={
          openPicker === 'substatus'
        }
        title="Select Sub Status"
        data={subStatuses}
        selectedId={selectedSubStatusId}
        onPick={(opt) => {
          setSelectedSubStatusId(
            Number(opt.id),
          );
          setSelectedSubStatusName(
            opt.name,
          );
        }}
        onClose={() => setOpenPicker(null)}
      />
    </View>
  );
}

/* =========================================================
   STYLES
========================================================= */

const styles = StyleSheet.create({
  container: {
    paddingBottom: 8,
  },

  card: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginTop: 10,
    borderRadius: 17,
    padding: 15,
    borderWidth: 1,
    borderColor: '#E8EAF1',
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.035,
    shadowRadius: 7,
    elevation: 1,
  },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  sectionIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#EEF0FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#292E3E',
  },

  sectionSubtitle: {
    marginTop: 2,
    fontSize: 9.5,
    color: '#9298A7',
  },

  tickButton: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#596AF0',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },

  divider: {
    height: 1,
    backgroundColor: '#ECEEF3',
    marginTop: 14,
    marginBottom: 2,
  },

  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },

  item: {
    width: '50%',
    flexDirection: 'row',
    paddingTop: 14,
    paddingRight: 10,
  },

  iconBox: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: '#F5F6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },

  itemContent: {
    flex: 1,
    minWidth: 0,
  },

  label: {
    fontSize: 8.5,
    fontWeight: '700',
    color: '#9AA0AE',
    letterSpacing: 0.35,
  },

  value: {
    marginTop: 3,
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: '600',
    color: '#414858',
    flexShrink: 1,
  },

  valueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
  },

  remarksBox: {
    marginTop: 12,
    backgroundColor: '#F7F8FA',
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: '#ECEEF2',
  },

  remarksText: {
    fontSize: 12,
    lineHeight: 18,
    color: '#596274',
  },

  /* ---------- Modal ---------- */

  modalBackdrop: {
    flex: 1,
    backgroundColor:
      'rgba(20, 22, 30, 0.45)',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },

  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    maxHeight: '75%',
  },

  modalTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#252A3A',
    marginBottom: 8,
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